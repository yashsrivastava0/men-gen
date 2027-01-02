import { expect, type Locator, type Page, test } from "@playwright/test";
import { PREVIEW_SIDE } from "~/lib/layout";

const HOME = "/?tod=day&still=1";

async function rect(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error("element has no box");
  return b;
}

const field = (page: Page) => page.getByLabel("Describe your app");
const heroPhone = (page: Page) => page.getByRole("figure", { name: /^Example app preview/ }).first();
const promptBox = (page: Page) => page.locator("form").filter({ has: field(page) });

// The five window sizes of the brief: nothing overlaps the headline, the phone is never tiny or
// cut off, and the box covers only the phone's base (V3's first screen), inside the window with the
// approval line under it.
for (const [w, h] of [
  [1440, 900],
  [1920, 1080],
  [1366, 650],
  [820, 1180],
  [390, 844],
] as const) {
  test(`first screen fits at ${w} x ${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(HOME);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(1600); // the entrance settles
    const head = await rect(page.getByRole("heading", { level: 1 }));
    const phone = await rect(heroPhone(page));
    const form = await rect(promptBox(page));
    expect(phone.y).toBeGreaterThanOrEqual(head.y + head.height - 1);
    expect(phone.height).toBeGreaterThan(h * 0.38);
    expect(phone.x).toBeGreaterThanOrEqual(0);
    expect(phone.x + phone.width).toBeLessThanOrEqual(w);
    expect(form.y).toBeLessThan(phone.y + phone.height);
    expect(form.y).toBeGreaterThan(phone.y + phone.height * 0.85);
    const note = await rect(page.locator("#hero-note"));
    expect(note.y).toBeGreaterThanOrEqual(form.y + form.height - 1);
    expect(note.y + note.height).toBeLessThanOrEqual(h);
  });
}

test("typing glides the phone aside and sketches the closest example; Escape glides back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await field(page).click();
  await field(page).pressSequentially("Let patients book clinic visits", { delay: 5 });
  await expect(page.getByText(/Example preview · Riverside Clinic/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Safety checks", exact: true })).toBeVisible();
  await page.waitForTimeout(900);
  const phone = await rect(heroPhone(page));
  const form = await rect(promptBox(page));
  if (PREVIEW_SIDE === "right") expect(phone.x).toBeGreaterThan(form.x + form.width);
  else expect(phone.x + phone.width).toBeLessThan(form.x);

  await field(page).press("Escape");
  await expect(page.getByText(/Example preview/)).toBeHidden();
  await expect(field(page)).toHaveValue("Let patients book clinic visits");
});

test("under 768 px the box grows in place and the phone stays above it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(HOME);
  await field(page).click();
  await field(page).pressSequentially("Sell plants online", { delay: 5 });
  await page.waitForTimeout(900);
  const phone = await rect(heroPhone(page));
  const form = await rect(promptBox(page));
  expect(phone.y + phone.height).toBeLessThanOrEqual(form.y + 1);
  expect(form.y + form.height).toBeLessThanOrEqual(844);
});

test("a chip replaces the text with that example", async ({ page }) => {
  await page.goto(HOME);
  await field(page).click();
  await field(page).pressSequentially("An app", { delay: 5 });
  await page.getByRole("button", { name: "Clinic visits", exact: true }).click();
  await expect(field(page)).toHaveValue(/clinic visits/);
  await expect(field(page)).toBeFocused();
});

test("'Build my app' with an empty box starts from the example idea", async ({ page }) => {
  await page.goto(HOME);
  // the placeholder is the example idea the phone shows
  const example = (await field(page).getAttribute("placeholder")) ?? "";
  expect(example.length).toBeGreaterThan(10);
  await page.getByRole("button", { name: /Build my app/ }).click();
  await expect(field(page)).toHaveValue(example);
  await expect(page).toHaveURL(/\/\?tod=day/);
});

test("sending the idea signed out opens sign-in over the homepage and keeps the idea", async ({ page }) => {
  await page.goto(HOME);
  await field(page).fill("Let members book yoga classes");
  await page.getByRole("button", { name: /Build my app/ }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to build your app" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Your idea is saved")).toBeVisible();
  await expect(dialog.getByText("Let members book yoga classes")).toBeVisible();
  await expect(page).not.toHaveURL(/sign-in/);
  const saved = await page.evaluate(() => localStorage.getItem("mobigen-ui") ?? "");
  expect(saved).toContain("Let members book yoga classes");

  // closing it keeps the idea in the box
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(field(page)).toHaveValue("Let members book yoga classes");
});

test("an idea that came back after a reload is sent without typing again", async ({ page }) => {
  await page.goto(HOME);
  await field(page).fill("Let members book yoga classes");
  await page.reload();
  await expect(field(page)).toHaveValue("Let members book yoga classes");
  await page.getByRole("button", { name: /Build my app/ }).click();
  await expect(page.getByRole("dialog", { name: "Sign in to build your app" })).toBeVisible();
});

test("signing in from the dialog goes on to the new workspace", async ({ page }) => {
  await page.goto(HOME);
  await field(page).fill("Let members book yoga classes");
  await page.getByRole("button", { name: /Build my app/ }).click();
  const dialog = page.getByRole("dialog", { name: "Sign in to build your app" });
  await dialog.getByLabel("Email").fill("asha.rao@example.com");
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)[\w-]+/);
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Let members book yoga classes").first()).toBeVisible();
});

test("sending the idea signed in goes straight to the workspace", async ({ page }) => {
  await page.goto("/sign-in?tod=day&still=1");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await page.goto(HOME);
  await field(page).fill("Let members book yoga classes");
  await page.getByRole("button", { name: /Build my app/ }).click();
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)[\w-]+/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Let members book yoga classes").first()).toBeVisible();
});

test("the menu's section links scroll to their sections", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "For companies" }).click();
  await expect(page).toHaveURL(/#companies$/);
  await expect
    .poll(() =>
      page.evaluate(() =>
        Math.round(document.getElementById("companies")?.getBoundingClientRect().top ?? 9999),
      ),
    )
    .toBeLessThan(120);
});

test("the end of the page leads back up to the prompt, ready to type", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await page.locator("#end").getByRole("link", { name: "Describe your app" }).click();
  await expect(field(page)).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
});

test("with reduced motion the composer still opens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await field(page).click();
  await field(page).pressSequentially("Let patients book clinic visits", { delay: 5 });
  await expect(page.getByText(/Example preview · Riverside Clinic/)).toBeVisible();
});

test("the microphone says the demo takes typed ideas, as V3 does", async ({ page }) => {
  await page.goto(HOME);
  await page.getByRole("button", { name: "Voice input" }).click();
  await expect(page.getByRole("status").filter({ hasText: "typed ideas" })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "typed ideas" })).toBeHidden({ timeout: 5000 });
});

// The bar of the public pages on a phone: the brand, the sections, the way in or to their projects, the
// light and the meadow. What has no room beside the buttons is in the menu of the sections.
for (const who of ["signed in", "signed out"] as const)
  for (const width of [320, 360, 390, 430])
    test(`every button of the menu is on the page at ${width} px, ${who}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(
        (ui) => localStorage.setItem("mobigen-ui", ui),
        JSON.stringify({ state: { signedIn: who === "signed in", userName: "Asha Rao" }, version: 0 }),
      );
      const way = who === "signed in" ? "My projects" : "Sign in";
      const menu = page.getByRole("navigation", { name: "Main" });
      for (const path of ["/", "/no-such-page"]) {
        await page.goto(`${path}?tod=day&still=1`);
        await expect(menu.getByRole("button", { name: "Pause meadow motion" })).toBeVisible();
        // the saved sign-in is read once the page runs
        const link = menu.getByRole("link", { name: way });
        const sections = menu.getByRole("button", { name: "Sections" });
        await expect(menu.getByRole("link", { name: way, includeHidden: true }).first()).toBeAttached();
        for (const part of await menu.locator("a:visible, button:visible").all()) {
          const box = await rect(part);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
        }
        // the way to their projects (or in) is always there: in the bar, or one tap away
        if (!(await link.isVisible())) await sections.click();
        await expect(link).toHaveCount(1);
        await expect(link).toBeInViewport({ ratio: 1 });
      }
    });
