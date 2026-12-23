import { expect, type Page, test } from "@playwright/test";

// The living meadow (app/scene/living/, app/components/scene/SceneCanvas.tsx): ChatGPT's V3
// photographs with their moving plants and insects, day and night, the pause button, and the
// drawing pace. ?scene-debug=1 exposes window.__meadow.stats(); timing checks use generous bounds,
// so a busy test machine does not make them flaky.

type DebugWindow = Window & { __meadow?: { stats(): { draws: number; mix: number } } };

const signedIn = JSON.stringify({
  state: { signedIn: true, userName: "Asha", light: "day", draftIdea: "" },
  version: 0,
});

async function seed(page: Page, ui: string) {
  await page.addInitScript((value) => {
    if (sessionStorage.getItem("motion-seeded")) return;
    sessionStorage.setItem("motion-seeded", "1");
    localStorage.setItem("mobigen-ui", value);
  }, ui);
}

async function openLive(page: Page, path: string, query = "tod=day") {
  const sep = path.includes("?") ? "&" : "?";
  await page.goto(`${path}${sep}${query}&scene-debug=1`);
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
}

const stats = (page: Page) =>
  page.evaluate(() => (window as DebugWindow).__meadow?.stats() ?? { draws: 0, mix: -1 });

/** Frames the meadow drew over `ms` milliseconds. */
async function drawsOver(page: Page, ms: number): Promise<number> {
  const before = (await stats(page)).draws;
  await page.waitForTimeout(ms);
  return (await stats(page)).draws - before;
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the meadow is the still photograph: the moving layer is hidden and never draws", async ({ page }) => {
    await openLive(page, "/");
    await expect(page.locator("[data-scene-live] canvas")).toBeHidden();
    await expect(page.locator("[data-scene-live] img")).toBeVisible();
    await page.mouse.wheel(0, 1200);
    expect(await drawsOver(page, 1200)).toBe(0);
  });
});

test("the hero draws at the display's rate; the workspace at 30 frames a second or less", async ({
  page,
}) => {
  await openLive(page, "/");
  await page.waitForTimeout(600);
  expect(await drawsOver(page, 2000)).toBeGreaterThan(70);

  await seed(page, signedIn);
  await openLive(page, "/app");
  await page.waitForTimeout(1200);
  const calm = await drawsOver(page, 2000);
  expect(calm).toBeGreaterThan(20);
  expect(calm).toBeLessThanOrEqual(68);
});

test("the meadow keeps running through a page change: the same canvas, no restart", async ({ page }) => {
  await openLive(page, "/");
  await page.evaluate(() => {
    (window as Window & { __canvas?: Element | null }).__canvas =
      document.querySelector("[data-scene-live] canvas");
  });
  await page.getByRole("link", { name: "Sign in" }).first().click();
  await expect(page).toHaveURL(/\/sign-in/);
  const same = await page.evaluate(
    () =>
      (window as Window & { __canvas?: Element | null }).__canvas ===
      document.querySelector("[data-scene-live] canvas"),
  );
  expect(same).toBe(true);
  expect(await drawsOver(page, 800)).toBeGreaterThan(5);
});

test("the light's photograph is preloaded before the first paint, and only that one", async ({ page }) => {
  const preloads = (p: Page) =>
    p.evaluate(() =>
      [...document.querySelectorAll('link[rel="preload"][as="image"]')].map((l) => l.getAttribute("href")),
    );
  await page.goto("/?tod=night&still=1");
  expect(await preloads(page)).toEqual(["/meadow/night.webp"]);
  await page.goto("/?tod=day&still=1");
  expect(await preloads(page)).toEqual(["/meadow/day.webp"]);
});

test("the moon turns the meadow to night through a blend, and the choice is kept", async ({ page }) => {
  await page.goto("/?scene-debug=1");
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator("html")).toHaveAttribute("data-phase", "day");
  // the night artwork loads after the day's: wait until a change can blend
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Night mode" }).first().click();
  await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
  await page.waitForTimeout(700);
  const middle = (await stats(page)).mix;
  expect(middle).toBeGreaterThan(0.05);
  expect(middle).toBeLessThan(0.98);
  await expect.poll(async () => (await stats(page)).mix, { timeout: 4000 }).toBe(1);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
  await expect(page.getByRole("button", { name: "Night mode" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("pause holds the meadow still and play starts it again", async ({ page }) => {
  await openLive(page, "/");
  const pause = page.getByRole("button", { name: "Pause meadow motion" }).first();
  await pause.click();
  await expect(page.getByRole("button", { name: "Play meadow motion" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.waitForTimeout(300);
  expect(await drawsOver(page, 1000)).toBe(0);
  await page.getByRole("button", { name: "Play meadow motion" }).first().click();
  expect(await drawsOver(page, 1000)).toBeGreaterThan(20);
});
