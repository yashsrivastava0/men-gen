import { expect, type Page, test } from "@playwright/test";

/** The scripts of the homepage's lower parts, and the recordings they draw. */
const LOWER = /\/assets\/(Journey|Examples|Companies|End|recording)-[\w-]+\.js/;

/** A slow line: what the lower parts need arrives 1.5 seconds after it was asked for. */
async function slowLine(page: Page): Promise<{ arrived: () => number }> {
  let arrived = 0;
  await page.route(LOWER, async (route) => {
    await new Promise((r) => setTimeout(r, 1500));
    arrived += 1;
    await route.continue().catch(() => {});
  });
  return { arrived: () => arrived };
}

const field = (page: Page) => page.getByLabel("Describe your app", { exact: true });

/** Brings a control into the window and presses it in the same moment, before its script can be there. */
async function pressAtOnce(page: Page, part: string, name: string | RegExp) {
  const control = page.locator(part).getByRole("button", { name });
  await control.evaluate((el: HTMLElement) => {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.click();
  });
  return control;
}

test.describe("on a slow line the first press counts", () => {
  test("an answer to the question", async ({ page }) => {
    const line = await slowLine(page);
    await page.goto("/?tod=day");
    const cash = await pressAtOnce(page, "#how", /Cash with the waiter/);
    expect(line.arrived()).toBe(0);
    await expect(cash).toHaveAttribute("aria-pressed", "true", { timeout: 8000 });
  });

  test("taking back what was corrected in the Brief", async ({ page }) => {
    const line = await slowLine(page);
    await page.goto("/?tod=day");
    const brief = page.locator('[data-scene="brief"]');
    await expect(brief.getByText(/about 20 minutes/)).toBeAttached();
    await pressAtOnce(page, '[data-scene="brief"]', /Undo/);
    expect(line.arrived()).toBe(0);
    await expect(brief.getByText(/about 15 minutes/)).toBeAttached({ timeout: 8000 });
    await expect(brief.getByText(/about 20 minutes/)).toHaveCount(0);
  });

  test("changing a line of the Brief", async ({ page }) => {
    await slowLine(page);
    await page.goto("/?tod=day");
    await pressAtOnce(page, '[data-scene="brief"]', /Change.*Paying|Paying.*Change/);
    await expect(page.locator('[data-scene="brief"]').getByRole("textbox")).toBeVisible({ timeout: 8000 });
  });

  test("someone's role on the large map", async ({ page }) => {
    const line = await slowLine(page);
    await page.goto("/?tod=day");
    const driver = await pressAtOnce(page, "#companies", /^Driver$/);
    expect(line.arrived()).toBe(0);
    await expect(driver).toHaveAttribute("aria-pressed", "true", { timeout: 8000 });
    await expect(page.locator("#companies").getByText(/^Driver opens \d+ of the \d+ screens/)).toBeVisible();
  });

  test("the end leads up to the box, ready to type", async ({ page }) => {
    await slowLine(page);
    await page.goto("/?tod=day");
    const start = page.locator("#end").getByRole("link", { name: "Describe your app" });
    await start.evaluate((el: HTMLElement) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      el.click();
    });
    await expect(field(page)).toBeFocused();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
    await expect(page).toHaveURL(/\/\?tod=day$/);
  });

  test("every link leads where it says, also without a script", async ({ page, browser, baseURL }) => {
    await slowLine(page);
    await page.goto("/?tod=day");
    await page
      .locator("#examples")
      .getByRole("link", { name: /Look through Sunrise Yoga/ })
      .click();
    await expect(page).toHaveURL(/\/examples\/yoga-studio\//);

    const plain = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const still = await plain.newPage();
    await still.goto("/");
    const links = await still
      .locator(":is(#how, #examples, #companies, #end) a:not([inert] a)")
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")));
    expect(links.length).toBeGreaterThanOrEqual(5);
    for (const href of links) expect(href).toMatch(/^(\/examples\/[\w-]+(\/plan)?|#idea|https:\/\/\S+)$/);
    await plain.close();
  });
});

test("without a connection the lower parts stay readable, and work once there is one", async ({ page }) => {
  let broken = true;
  await page.route(LOWER, (route) => (broken ? route.abort() : route.continue()));
  await page.goto("/?tod=day");
  const driver = await pressAtOnce(page, "#companies", /^Driver$/);
  await page.waitForTimeout(800);
  await expect(page.getByRole("heading", { name: "A plan your whole company can check" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toHaveCount(0);
  broken = false;
  await expect(driver).toHaveAttribute("aria-pressed", "true", { timeout: 12_000 });
});

/** What the travelling phone covers at this moment: words and buttons that can be seen. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const phone = document.querySelector<HTMLElement>(".journey-phone");
    if (!phone || phone.style.visibility === "hidden" || Number(phone.style.opacity) < 0.1) return [];
    const at = phone.getBoundingClientRect();
    const seen = (el: Element | null): boolean => {
      for (let e = el; e && e !== document.body; e = e.parentElement) {
        const css = getComputedStyle(e);
        if (css.visibility === "hidden" || css.display === "none" || Number(css.opacity) < 0.35) return false;
      }
      return true;
    };
    /** The part of a word's box that is not cut off by the windows it lies in. */
    const shown = (el: Element, box: DOMRect) => {
      let { left, right, top, bottom } = box;
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
        if (getComputedStyle(e).overflow === "visible") continue;
        const r = e.getBoundingClientRect();
        [left, right] = [Math.max(left, r.left), Math.min(right, r.right)];
        [top, bottom] = [Math.max(top, r.top), Math.min(bottom, r.bottom)];
      }
      return { left, right, top, bottom };
    };
    const hits: string[] = [];
    // the prompt box lies over the phone, so nothing of it is ever covered
    const words = document.createTreeWalker(document.querySelector("main") as Element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const el = node.parentElement;
      if (
        !node.textContent?.trim() ||
        !el ||
        el.closest(".journey-phone, .hero-float, .hero-box, .sr-only, svg")
      )
        continue;
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const box = shown(el, rect);
        const [w, h] = [
          Math.min(box.right, at.right) - Math.max(box.left, at.left),
          Math.min(box.bottom, at.bottom) - Math.max(box.top, at.top),
        ];
        if (w > 2 && h > 2 && box.bottom > 0 && box.top < window.innerHeight && seen(el))
          hits.push(node.textContent.trim().slice(0, 40));
      }
    }
    return hits;
  });

for (const [w, h] of [
  [1528, 732],
  [1440, 900],
  [1920, 1080],
  [1366, 650],
  [1024, 768],
] as const)
  test(`the phone never stands on a word or a button at ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/?tod=day");
    await page.mouse.wheel(0, 30);
    await expect(page.locator(".journey-phone")).toBeAttached();
    const end = await page.evaluate(() => {
      const how = document.getElementById("how") as HTMLElement;
      return how.offsetTop + how.offsetHeight;
    });
    const found: Record<string, string[]> = {};
    for (let y = 0; y < end; y += 36) {
      await page.evaluate((to) => window.scrollTo(0, to), y);
      // the names on the map fade within a quarter of a second
      await page.waitForTimeout(40);
      let hits = await covered(page);
      if (hits.length) {
        await page.waitForTimeout(320);
        hits = await covered(page);
      }
      if (hits.length) found[y] = hits;
    }
    expect(found).toEqual({});
  });

test("on a phone the sheet covers the phone, and never the phone a word", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?tod=day");
  await page.mouse.wheel(0, 30);
  const end = await page.evaluate(() => {
    const how = document.getElementById("how") as HTMLElement;
    return how.offsetTop + how.offsetHeight;
  });
  const found: Record<string, string[]> = {};
  for (let y = 0; y < end; y += 60) {
    await page.evaluate((to) => window.scrollTo(0, to), y);
    await page.waitForTimeout(40);
    const hits = await page.evaluate(() => {
      const under: string[] = [];
      for (const el of document.querySelectorAll(".journey-sheet :is(h2, h3, p, button, dt, dd)")) {
        const box = el.getBoundingClientRect();
        for (const x of [0.1, 0.3, 0.5, 0.7])
          for (const spot of [box.top + 4, box.bottom - 4]) {
            const top = document.elementFromPoint(box.left + box.width * x, spot);
            if (top?.closest(".journey-spot")) under.push(el.textContent?.trim().slice(0, 40) ?? "");
          }
      }
      return [...new Set(under)];
    });
    if (hits.length) found[y] = hits;
  }
  expect(found).toEqual({});
});
