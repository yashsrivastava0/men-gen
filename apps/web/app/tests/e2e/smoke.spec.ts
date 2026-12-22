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
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.getByText("Let members book yoga classes").first()).toBeVisible();
});

test("homepage has no serious accessibility problems", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});
