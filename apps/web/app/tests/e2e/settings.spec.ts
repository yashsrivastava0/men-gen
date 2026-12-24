import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import type { SavedProject } from "~/session/projects";
import { DAY, savedAt, seed, seriousA11y } from "./help";

// The settings, and the browser's message when it is the person's turn.

interface Shown {
  title: string;
  body: string;
  silent: boolean;
}
interface Fake {
  asked: number;
  shown: Shown[];
  open: () => void;
}

/** Stands in for the browser's messages: `answer` is what the person says to the browser's question. */
async function withMessages(page: Page, answer: NotificationPermission) {
  await page.addInitScript((answer) => {
    const fake: Fake = { asked: 0, shown: [], open: () => {} };
    class Message {
      static get permission() {
        return sessionStorage.getItem("fake-permission") ?? "default";
      }
      static async requestPermission() {
        fake.asked++;
        sessionStorage.setItem("fake-permission", answer);
        return answer;
      }
      onclick: (() => void) | null = null;
      constructor(title: string, { body = "", silent = false }: NotificationOptions) {
        fake.shown.push({ title, body, silent: silent === true });
        fake.open = () => this.onclick?.();
      }
      close() {}
    }
    Object.assign(window, { Notification: Message, fake });
    // the person is looking at something else
    document.hasFocus = () => false;
  }, answer);
}
const fake = (page: Page) =>
  page.evaluate(() => {
    const { asked, shown } = (window as unknown as { fake: Fake }).fake;
    return { asked, shown };
  });

/** A closed project we work on, which comes to the person by itself in a moment. */
function working(inMs: number): SavedProject {
  const saved = savedAt("clinic-appointments", "brief");
  return {
    ...saved,
    id: "p-clinic",
    name: "Dental clinic",
    summary: { ...saved.summary, turn: "mobigen", line: "Writing your Brief" },
    ahead: { at: Date.now() + inMs, summary: saved.summary },
  };
}

const telling = (page: Page) => page.getByRole("group", { name: "Tell me when it is my turn" });

test("after a yes, the browser says when it is one's turn, and leads there", async ({ page }) => {
  await withMessages(page, "granted");
  await seed(page, working(6000));
  await page.goto(`/app/settings?${DAY}`);
  await expect(telling(page)).toBeVisible();
  // nobody has asked for anything yet
  expect(await fake(page)).toEqual({ asked: 0, shown: [] });
  await telling(page).getByRole("button", { name: "On" }).click();
  await expect(page.getByText("Your browser tells you while this tab is open.")).toBeVisible();
  expect((await fake(page)).asked).toBe(1);
  await expect
    .poll(async () => (await fake(page)).shown, { timeout: 15_000 })
    .toEqual([{ title: "Dental clinic", body: "Your Brief is waiting for you", silent: true }]);
  await page.evaluate(() => (window as unknown as { fake: Fake }).fake.open());
  await expect(page).toHaveURL(/\/app\/p\/p-clinic\/brief/);
});

test("without a yes nothing is asked and nothing is shown", async ({ page }) => {
  await withMessages(page, "granted");
  await seed(page, working(1500));
  await page.goto(`/app/settings?${DAY}`);
  await expect(telling(page)).toBeVisible();
  await page.waitForTimeout(3000);
  await page.getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your Brief is waiting for you");
  expect(await fake(page)).toEqual({ asked: 0, shown: [] });
});

test("a no is said plainly, and is not asked again", async ({ page }) => {
  await withMessages(page, "denied");
  await seed(page, working(3000));
  await page.goto(`/app/settings?${DAY}`);
  await telling(page).getByRole("button", { name: "On" }).click();
  await expect(page.getByText("Your browser blocks messages from Mobigen.")).toBeVisible();
  await expect(telling(page).getByRole("button", { name: "Off" })).toHaveAttribute("aria-pressed", "true");
  await telling(page).getByRole("button", { name: "On" }).click();
  await page.waitForTimeout(3500);
  expect(await fake(page)).toEqual({ asked: 1, shown: [] });
});

test("light and the paused meadow are kept", async ({ page }) => {
  await seed(page);
  await page.goto("/app/settings?still=1");
  await page.getByRole("group", { name: "Light" }).getByRole("button", { name: "Night" }).click();
  await page.getByRole("group", { name: "Moving meadow" }).getByRole("button", { name: "Off" }).click();
  await page.reload();
  const pressed = (group: string, name: string) =>
    expect(page.getByRole("group", { name: group }).getByRole("button", { name })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  await pressed("Light", "Night");
  await pressed("Moving meadow", "Off");
  await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
  expect(await seriousA11y(page)).toEqual([]);
});

test("a night chosen here wins over the light in the address", async ({ page }) => {
  await seed(page);
  await page.goto(`/app/settings?${DAY}`);
  await page.getByRole("group", { name: "Light" }).getByRole("button", { name: "Night" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
});

test("what this browser keeps can be saved as a file", async ({ page }) => {
  await seed(page, { ...working(0), live: { compass: "ses_not_for_the_file" } });
  await page.goto(`/app/settings?${DAY}`);
  await expect(page.getByText(/^1 project with every answer, \d+ KB$/)).toBeVisible();
  const waiting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save as a file" }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("mobigen-projects.json");
  const text = readFileSync(await file.path(), "utf8");
  const saved = JSON.parse(text);
  expect(saved.settings.name).toBe("Asha Rao");
  expect(saved.projects).toHaveLength(1);
  expect(saved.projects[0].name).toBe("Dental clinic");
  expect(saved.projects[0].commands.length).toBeGreaterThan(0);
  expect(text).not.toContain("ses_not_for_the_file");
});

test("everything can be deleted, after a warning", async ({ page }) => {
  await seed(page, working(0));
  await page.goto(`/app/settings?${DAY}`);
  await page.getByRole("button", { name: "Delete everything" }).click();
  const warning = page.getByRole("alertdialog", { name: "Delete everything in this browser?" });
  await expect(warning).toContainText(
    "1 project, the idea you typed, your name and your settings are deleted",
  );
  await expect(warning).toContainText("This cannot be undone.");
  await expect(warning.getByRole("button", { name: "Keep everything" })).toBeFocused();
  expect(await seriousA11y(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(warning).toHaveCount(0);
  await page.getByRole("button", { name: "Delete everything" }).click();
  await warning.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/(\?.*)?$/);
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
  const kept = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(kept).not.toContain("Asha");
  expect(kept).not.toContain("clinic");
});
