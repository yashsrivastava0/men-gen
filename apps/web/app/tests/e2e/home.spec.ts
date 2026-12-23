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

test("an example fills the prompt and goes back up to it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(HOME);
  await page.getByRole("button", { name: /Start from this idea.*Plant shop/ }).click();
  await expect(field(page)).toHaveValue("Sell our plants online with delivery to the door");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThan(5);
  // none of our examples is a plant shop: the phone says that this is only a first sketch
  await expect(page.getByText("A first sketch", { exact: true })).toBeVisible();
});

test("the journey has its sections and reports scroll progress", async ({ page }) => {
  await page.goto(HOME);
  for (const name of [
    /From an idea to an approved plan/,
    /Any kind of app/,
    /Careful by design/,
    /What will you build/,
  ])
    await expect(page.getByRole("heading", { level: 2, name })).toBeAttached();
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY > 0)).toBe(true);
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
