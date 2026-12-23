import { expect, type Page, test } from "@playwright/test";
import { openAt } from "./help";

// The living meadow (app/scene/living/, app/components/scene/SceneCanvas.tsx): ChatGPT's V3
// photographs with their moving plants and insects, day and night, the pause button, and the
// drawing pace. ?scene-debug=1 exposes window.__meadow.stats(); timing checks use generous bounds,
// so a busy test machine does not make them flaky.

type DebugWindow = Window & { __meadow?: { stats(): { draws: number; mix: number } } };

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

/**
 * Frames the meadow drew and frames the browser had to give, over the same time. The browser's own rate
 * is not always 60: a laptop whose battery runs low gets 30, a busy one fewer.
 */
function drawsAndFrames(page: Page, ms: number) {
  return page.evaluate(
    (ms) =>
      new Promise<{ draws: number; frames: number; seconds: number }>((done) => {
        const drawn = () => (window as DebugWindow).__meadow?.stats().draws ?? 0;
        const before = drawn();
        const from = performance.now();
        let frames = 0;
        const next = () => {
          frames += 1;
          const seconds = (performance.now() - from) / 1000;
          if (seconds * 1000 < ms) requestAnimationFrame(next);
          else done({ draws: drawn() - before, frames, seconds });
        };
        requestAnimationFrame(next);
      }),
    ms,
  );
}

test("the hero draws at the display's rate", async ({ page }) => {
  await openLive(page, "/");
  await page.waitForTimeout(600);
  const { draws, frames, seconds } = await drawsAndFrames(page, 2000);
  // every frame there is, up to 60 a second (a faster display may get every second one)
  expect(draws).toBeGreaterThan(Math.min(frames, seconds * 60) * 0.9);
});

test("behind a project the meadow rests, and an approval sends a gust through it", async ({ page }) => {
  await openAt(page, "clinic-appointments", "brief", { query: "tod=day&scene-debug=1" });
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator('.meadow[data-soft="true"]')).toHaveCount(1);
  await page.waitForTimeout(1300);
  expect(await drawsOver(page, 1200)).toBe(0);
  await page.getByRole("button", { name: "Approve the Brief" }).click();
  await expect(page.locator('.meadow[data-gust="true"]')).toHaveCount(1);
  expect(await drawsOver(page, 1200)).toBeGreaterThan(15);
  // and then it rests again
  await page.waitForTimeout(2200);
  expect(await drawsOver(page, 800)).toBe(0);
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
  // every value on the way: it must pass through the middle, not jump
  const values = await page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const seen: number[] = [];
        const look = () => {
          const mix = (window as DebugWindow).__meadow?.stats().mix ?? -1;
          seen.push(mix);
          if (mix === 1 || seen.length > 1200) done(seen);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  expect(values.at(-1)).toBe(1);
  expect(values.some((v) => v > 0.05 && v < 0.98)).toBe(true);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-phase", "night");
  await expect(page.getByRole("button", { name: "Night mode" }).first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("without a network the photograph stays, and it moves when the network is back", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route(/meadow[^/]*\.js/, (route) => route.abort("internetdisconnected"));
  await page.goto("/?tod=day");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.unroute(/meadow[^/]*\.js/);
  await context.setOffline(true);
  await context.setOffline(false);
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
});

test("whoever chose the night never sees the day while a page loads", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("mobigen-ui", JSON.stringify({ state: { light: "night" }, version: 0 }));
    const seen: (string | null)[] = [];
    Object.assign(window, { lights: seen });
    new MutationObserver(() => {
      const light = document.documentElement?.getAttribute("data-phase") ?? null;
      if (light && light !== seen.at(-1)) seen.push(light);
    }).observe(document, { attributes: true, attributeFilter: ["data-phase"], subtree: true });
  });
  for (const path of ["/", "/app"]) {
    await page.goto(`${path}?still=1`);
    await expect(page.getByRole("button", { name: "Night mode" }).first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(await page.evaluate(() => (window as unknown as { lights: string[] }).lights)).toEqual(["night"]);
  }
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
