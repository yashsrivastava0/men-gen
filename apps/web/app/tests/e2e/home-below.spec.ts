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
