import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("homepage says what it is and has one coral action", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  await expect(page.getByText("AI mobile app builder").first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Type it\. Tap it\./);
  await expect(page.getByRole("button", { name: /Build my app/ })).toBeVisible();
});

test("typed idea survives sign-in", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  const box = page.getByLabel("Describe your app").first();
  await box.fill("Let members book yoga classes");
  await page
    .getByRole("button", { name: /Build my app/ })
    .first()
    .click();
  // the sign-in opens over the homepage, with the idea in it
  const dialog = page.getByRole("dialog", { name: "Sign in to build your app" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Let members book yoga classes")).toBeVisible();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/\?/);
  await dialog.getByRole("button", { name: "Continue with Google" }).click();
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)[\w-]+/);
  await expect(page.getByText("Let members book yoga classes").first()).toBeVisible();
});

test("homepage has no serious accessibility problems", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
