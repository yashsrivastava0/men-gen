import { expect, type Page, test } from "@playwright/test";

// The living meadow's motion and speed rules (app/scene/pace.ts, app/scene/poster.ts,
// app/components/scene/SceneCanvas.tsx). ?scene-debug=1 exposes window.__meadow (draw count,
// pace); timing checks use generous bounds, so a busy test machine does not make them flaky.

interface MeadowDebug {
  draws: number;
  sync: boolean;
  pace: () => { intervalMs: number; settling: boolean; pixelRatio: number };
}
type DebugWindow = Window & { __meadow?: MeadowDebug; __first?: MeadowDebug; __liveChanges?: string[] };

const signedIn = JSON.stringify({
  state: { signedIn: true, userName: "Asha", timeMode: "auto", draftIdea: "" },
  version: 0,
});

async function seedSignedIn(page: Page) {
  await page.addInitScript((ui) => {
    if (sessionStorage.getItem("motion-seeded")) return;
    sessionStorage.setItem("motion-seeded", "1");
    localStorage.setItem("mobigen-ui", ui);
  }, signedIn);
}

async function openLive(page: Page, path: string) {
  const sep = path.includes("?") ? "&" : "?";
  await page.goto(`${path}${sep}tod=day&scene-debug=1`);
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
  await page.evaluate(() => {
    const m = (window as DebugWindow).__meadow;
    if (m) m.sync = false;
  });
}

/** Frames the scene drew over `ms` milliseconds. */
async function drawsOver(page: Page, ms: number): Promise<number> {
  const before = await page.evaluate(() => (window as DebugWindow).__meadow?.draws ?? 0);
  await page.waitForTimeout(ms);
  const after = await page.evaluate(() => (window as DebugWindow).__meadow?.draws ?? 0);
  return after - before;
}

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the meadow is one still frame: nothing draws again, not even on scroll", async ({ page }) => {
    await openLive(page, "/");
    // the start-up changes (size, light) are drawn; after that, the scene is still
    await page.waitForTimeout(800);
    expect(await drawsOver(page, 1500)).toBe(0);
    await page.mouse.move(300, 300);
    await page.mouse.move(900, 500);
    await page.mouse.wheel(0, 1600);
    await page.waitForTimeout(400);
    await page.mouse.wheel(0, 1600);
    expect(await drawsOver(page, 1000)).toBe(0);
    // the camera stays at the hero framing, the posters' framing
    const pace = await page.evaluate(() => (window as DebugWindow).__meadow?.pace());
    expect(pace?.settling).toBe(false);
  });
});

test("calm pages draw at 30 fps or less while the homepage hero runs at full rate", async ({ page }) => {
  await seedSignedIn(page);
  await openLive(page, "/app");
  // wait for the camera glide into the workspace framing to finish
  await expect
    .poll(() => page.evaluate(() => (window as DebugWindow).__meadow?.pace().settling), { timeout: 10_000 })
    .toBe(false);
  await page.mouse.move(400, 400);
  const paced = await page.evaluate(() => (window as DebugWindow).__meadow?.pace().intervalMs ?? 0);
  expect(paced).toBeGreaterThan(30);
  const perSecond = (await drawsOver(page, 2000)) / 2;
  expect(perSecond).toBeLessThanOrEqual(33);
  expect(perSecond).toBeGreaterThan(5);

  await page.goto("/?tod=day&scene-debug=1");
  await expect(page.locator('[data-scene-live="true"]')).toHaveCount(1, { timeout: 15_000 });
  expect(await page.evaluate(() => (window as DebugWindow).__meadow?.pace().intervalMs)).toBe(0);
});

test("the meadow keeps running through a page change: no poster flash, no restart", async ({ page }) => {
  await seedSignedIn(page);
  await openLive(page, "/");
  await page.evaluate(() => {
    const w = window as DebugWindow;
    w.__first = w.__meadow;
    w.__liveChanges = [];
    const holder = document.querySelector("[data-scene-live]");
    if (holder)
      new MutationObserver(() => w.__liveChanges?.push(holder.getAttribute("data-scene-live") ?? "")).observe(
        holder,
        { attributes: true },
      );
  });
  const before = await page.evaluate(() => (window as DebugWindow).__meadow?.draws ?? 0);
  await page.getByLabel("Describe your app").first().fill("Let guests order dinner and pay");
  await page.getByRole("button", { name: /Build my app/ }).click();
  await expect(page).toHaveURL(/\/app\/p\//);
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => {
    const w = window as DebugWindow;
    return {
      same: w.__first === w.__meadow,
      draws: w.__meadow?.draws ?? 0,
      changes: w.__liveChanges ?? [],
      canvases: document.querySelectorAll("canvas").length,
    };
  });
  expect(after.same).toBe(true);
  expect(after.changes).toEqual([]);
  expect(after.canvases).toBe(1);
  expect(after.draws).toBeGreaterThan(before);
});

test("the light's poster is preloaded before the first paint, in the window's shape", async ({ page }) => {
  await page.goto("/?tod=golden&still=1");
  const preload = page.locator('link[rel="preload"][as="image"]');
  await expect(preload).toHaveAttribute("href", "/scene/poster-golden.jpg");
  await expect(preload).toHaveAttribute("fetchpriority", "high");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?tod=night&still=1");
  await expect(page.locator('link[rel="preload"][as="image"]')).toHaveAttribute(
    "href",
    "/scene/poster-night-tall.jpg",
  );
  // the CSS shows the same file the script preloaded
  const shown = await page.evaluate(
    () => getComputedStyle(document.querySelector("[data-scene-photo]") as Element).backgroundImage,
  );
  expect(shown).toContain("/scene/poster-night-tall.jpg");
});

test("the canvas draws at the window's size", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openLive(page, "/");
  const size = await page.evaluate(() => {
    const c = document.querySelector("canvas");
    return { w: c?.width ?? 0, h: c?.height ?? 0, dpr: window.devicePixelRatio };
  });
  expect(size.w).toBe(Math.round(1280 * Math.min(size.dpr, 1.5)));
  expect(size.h).toBe(Math.round(720 * Math.min(size.dpr, 1.5)));
  await page.setViewportSize({ width: 1000, height: 700 });
  await expect
    .poll(() => page.evaluate(() => document.querySelector("canvas")?.width))
    .toBe(Math.round(1000 * Math.min(size.dpr, 1.5)));
});
