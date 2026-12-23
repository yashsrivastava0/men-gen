import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { DAY, NIGHT, openAt, savedAt, seed, seriousA11y } from "./help";

// Whatever happens, the person knows where they are, that nothing is lost, and what to do next. The
// failures here are real ones: another tab, no network, a browser that does not save, damaged data.

const typing = (page: Page) => page.getByRole("textbox", { name: "Ask me anything, or add something" });
const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { level: 1, name });
const ui = (state: object) => JSON.stringify({ state, version: 0 });

/** What another tab of this browser does to the saved state. The open page hears of it by itself. */
async function elsewhere(context: BrowserContext, change: () => void) {
  const other = await context.newPage();
  await other.goto("/favicon.svg");
  await other.evaluate(change);
  await other.close();
}

/** From now on the browser takes nothing more for this page. `window.room` lets it save again. */
const noRoom = () => {
  const real = Storage.prototype.setItem;
  Storage.prototype.setItem = () => {
    throw new DOMException("no room", "QuotaExceededError");
  };
  Object.assign(window, {
    room: () => {
      Storage.prototype.setItem = real;
    },
  });
};

test("signed out on arrival: sign in, and back to the same place", async ({ page }) => {
  const { id } = await openAt(page, "clinic-appointments", "plan", { step: "brief" });
  await page.evaluate((text) => localStorage.setItem("mobigen-ui", text), ui({ signedIn: false }));
  await page.goto(`/app/p/${id}/brief?${DAY}`);
  await expect(page).toHaveURL(/\/sign-in\?next=/);
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/p/${id}/brief`));
});

test("the sign-in ends while working: it opens over the page, and nothing typed is lost", async ({
  page,
  context,
}) => {
  const { id } = await openAt(page, "table-ordering", "questions");
  await typing(page).fill("Half a sen");
  await elsewhere(context, () => {
    const saved = JSON.parse(localStorage.getItem("mobigen-ui") ?? "{}");
    saved.state = { ...saved.state, signedIn: false, userName: "" };
    localStorage.setItem("mobigen-ui", JSON.stringify(saved));
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Continue with Google" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/app/p/${id}/questions`));
  await expect(typing(page)).toHaveValue("Half a sen");
});

test("two tabs of one project keep in step", async ({ page, context }) => {
  const { id } = await openAt(page, "table-ordering", "questions");
  const other = await context.newPage();
  await other.goto(`/app/p/${id}/questions?${DAY}`);
  await typing(page).fill("We also do takeaway");
  await expect(typing(other)).toHaveValue("We also do takeaway");
  // what is done in the second tab goes on in the first; only someone who is writing stays where they are
  await other.getByRole("button", { name: "Decide the rest for me" }).click();
  await other.getByRole("button", { name: "Yes, decide the rest" }).click();
  await expect(other).toHaveURL(/\/brief(\?|$)/);
  await expect(typing(page)).toHaveValue("We also do takeaway");
  await page.getByRole("region", { name: "Conversation" }).getByRole("link", { name: /Brief/ }).click();
  await expect(page).toHaveURL(/\/brief(\?|$)/);
});

test("deleted in another tab: this page still has it and can bring it back", async ({ page, context }) => {
  await openAt(page, "table-ordering", "questions");
  await typing(page).fill("Do not lose this");
  await elsewhere(context, () => {
    const saved = JSON.parse(localStorage.getItem("mobigen-studio") ?? "{}");
    saved.state.projects = {};
    localStorage.setItem("mobigen-studio", JSON.stringify(saved));
  });
  await expect(heading(page, "Garden Kitchen was deleted")).toBeVisible();
  await page.getByRole("button", { name: "Bring it back" }).click();
  await expect(typing(page)).toHaveValue("Do not lose this");
  await page.getByRole("button", { name: "Decide the rest for me" }).click();
  await page.getByRole("button", { name: "Yes, decide the rest" }).click();
  await expect(page).toHaveURL(/\/brief(\?|$)/);
});

test.describe("a browser that does not save", () => {
  test("no room left while typing: the page stays, says so, and loses nothing", async ({ page }) => {
    const { id } = await openAt(page, "table-ordering", "questions");
    await typing(page).fill("Saved before");
    const saved = () =>
      page.evaluate(
        (p) => JSON.parse(localStorage.getItem("mobigen-studio") ?? "{}").state.projects[p].say,
        id,
      );
    await expect.poll(saved).toBe("Saved before");
    await page.evaluate(noRoom);
    await typing(page).fill("Saved before, and more");
    const note = page.getByRole("alert").filter({ hasText: "Your last changes are not saved" });
    await expect(note).toBeVisible();
    await expect(typing(page)).toHaveValue("Saved before, and more");
    expect(await saved()).toBe("Saved before");
    // the site goes on: an answer can be picked, another page opened, and the text is still there
    await page.locator("fieldset button[aria-pressed]").first().click();
    await note.getByRole("link", { name: "Go to your projects" }).click();
    await expect(page).toHaveURL(/\/app(\?|$)/);
    await expect(page.getByText("Your last changes are not saved")).toBeVisible();
    await page.goBack();
    await expect(typing(page)).toHaveValue("Saved before, and more");
    // as soon as there is room, everything is saved with the next change
    await page.evaluate(() => (window as unknown as { room: () => void }).room());
    await typing(page).fill("Saved again");
    await expect(note).toBeHidden();
    expect(await saved()).toBe("Saved again");
  });

  test("site data is blocked: a project can still be started, and the page says what that means", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get: () => {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.goto(`/?${DAY}`);
    await page.getByLabel("Describe your app").first().fill("Let guests order dinner from their table");
    await page
      .getByRole("button", { name: /Build my app/ })
      .first()
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "Continue with Google" }).click();
    await expect(page).toHaveURL(/\/app\/p\/\w+\/questions/);
    await expect(page.getByText("This browser saves nothing here")).toBeVisible();
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(page.getByText("Still blocked")).toBeVisible();
  });
});

test.describe("no network", () => {
  test("a project that was not loaded yet opens by itself when the network is back", async ({
    page,
    context,
  }) => {
    const project = savedAt("clinic-appointments", "brief");
    await seed(page, project);
    await page.goto(`/app?${DAY}`);
    const link = page.locator(`a[href^="/app/p/${project.id}"]`).first();
    await expect(link).toBeVisible();
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await link.click();
    await expect(heading(page, "You are offline")).toBeVisible();
    // the way back works without a network
    await page.getByRole("link", { name: "Go to your projects" }).click();
    await expect(link).toBeVisible();
    await link.click();
    await expect(heading(page, "You are offline")).toBeVisible();
    await context.setOffline(false);
    await expect(page.locator("[data-studio]")).toBeVisible();
  });

  test("a step that was not loaded yet waits for the network, and the conversation stays", async ({
    page,
    context,
  }) => {
    await openAt(page, "clinic-appointments", "plan", { step: "questions" });
    await page.waitForLoadState("networkidle");
    await context.setOffline(true);
    await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: "Research" }).click();
    await expect(page.getByRole("main").getByText("You are offline")).toBeVisible();
    await expect(page.getByRole("region", { name: "Conversation" })).toBeVisible();
    await context.setOffline(false);
    await expect(heading(page, "Research")).toBeVisible();
  });
});

test("a step that does not arrive leaves the rest of the project usable", async ({ page }) => {
  await openAt(page, "clinic-appointments", "plan", { step: "questions" });
  await page.waitForLoadState("networkidle");
  await page.route("**/assets/**", (route) => route.abort());
  const steps = page.getByRole("navigation", { name: "Steps" });
  await steps.getByRole("link", { name: "Research" }).click();
  await expect(heading(page, "The research did not load")).toBeVisible({ timeout: 10_000 });
  await steps.getByRole("link", { name: "Questions" }).click();
  await expect(heading(page, "The research did not load")).toBeHidden();
  await steps.getByRole("link", { name: "Research" }).click();
  await page.unroute("**/assets/**");
  await page.getByRole("button", { name: "Load the page again" }).click();
  await expect(heading(page, "Research")).toBeVisible();
});

test.describe("what an older or damaged browser holds", () => {
  test("projects of an older format are still there", async ({ page }) => {
    await seed(page);
    const old = { a: { idea: "An app for my yoga studio", recording: "yoga-studio", title: "Old one" } };
    await page.addInitScript(
      (text) => localStorage.setItem("mobigen-studio", text),
      JSON.stringify({ state: { projects: old, seeded: true }, version: 0 }),
    );
    await page.goto(`/app?${DAY}`);
    await expect(page.getByText("Old one").first()).toBeVisible();
    await page.goto(`/app/p/a?${DAY}`);
    await expect(page.locator("[data-studio]")).toBeVisible();
  });

  test("a damaged list does not stop the site, and a copy of it can be kept", async ({ page }) => {
    await page.addInitScript(
      (text) => {
        if (sessionStorage.getItem("damaged")) return;
        sessionStorage.setItem("damaged", "1");
        localStorage.setItem("mobigen-ui", text);
        localStorage.setItem("mobigen-studio", '{"state":{"projects":{"a"');
      },
      ui({ signedIn: true, userName: "Asha Rao" }),
    );
    await page.goto(`/app?${DAY}`);
    await expect(page.getByText("Some saved projects could not be read")).toBeVisible();
    const file = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save the copy" }).click();
    expect((await file).suggestedFilename()).toBe("mobigen-projects.json");
    await expect(page.getByText("Some saved projects could not be read")).toBeHidden();
  });
});

test.describe("addresses that lead nowhere", () => {
  test("an example by another name shows the ones there are", async ({ page }) => {
    await page.goto(`/examples/bicycle-shop?${DAY}`);
    await expect(heading(page, "There is no example by that name")).toBeVisible();
    await page.getByRole("link", { name: /Riverside Clinic/ }).click();
    await expect(page).toHaveURL(/\/examples\/clinic-appointments\/questions/);
  });

  test("a typo gets the page that was meant", async ({ page }) => {
    await seed(page);
    await page.goto(`/app/setings?${DAY}`);
    await page.getByRole("link", { name: /^Settings/ }).click();
    await expect(page).toHaveURL(/\/app\/settings/);
  });

  test("an unknown project shows the ones that are here", async ({ page }) => {
    const project = savedAt("yoga-studio", "brief");
    await seed(page, project);
    await page.goto(`/app/p/does-not-exist?${DAY}`);
    await page.getByRole("link", { name: /Sunrise Yoga/ }).click();
    await expect(page).toHaveURL(new RegExp(`/app/p/${project.id}/`));
  });
});

test("someone who comes back sees it in a low window too", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await openAt(page, "table-ordering", "research", { minutesAgo: 12, lastSeen: "brief" });
  const since = page.getByRole("region", { name: "Since you left" });
  await expect(since.getByRole("listitem").last()).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("button", { name: "Write my plan" })).toBeInViewport({ ratio: 1 });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("someone who comes back sees it without opening the conversation", async ({ page }) => {
    await openAt(page, "table-ordering", "research", { minutesAgo: 12, lastSeen: "brief" });
    const since = page.getByRole("region", { name: "Since you left" });
    await expect(since).toBeVisible();
    await since.getByRole("button", { name: "Close" }).click();
    await expect(since).toHaveCount(0);
  });
});

for (const [light, query] of [
  ["day", DAY],
  ["night", NIGHT],
] as const) {
  test(`these pages have no serious accessibility problems by ${light}`, async ({ page }) => {
    await seed(page, savedAt("yoga-studio", "brief"));
    for (const path of ["/projcts", "/app/p/does-not-exist", "/examples/bicycle-shop"]) {
      await page.goto(`${path}?${query}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await seriousA11y(page), path).toEqual([]);
    }
  });
}
