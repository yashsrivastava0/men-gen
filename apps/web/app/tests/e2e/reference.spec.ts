import { expect, test } from "@playwright/test";

// Without imported reference pictures (public/reference/manifest.json absent), the site must
// behave exactly as before: no background choice in the light menu, and ?background=reference
// falls back to the living meadow.

test("no background choice is offered until the reference pictures are imported", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  await page.getByRole("button", { name: /Change the time of day/ }).click();
  await expect(page.getByRole("menuitemradio", { name: "Night" })).toBeVisible();
  await expect(page.getByText("Reference picture")).toHaveCount(0);
});

test("?background=reference falls back to the living meadow when nothing was imported", async ({ page }) => {
  await page.goto("/?tod=day&still=1&background=reference");
  await expect(page.locator("[data-scene-live='true']")).toBeAttached({ timeout: 10_000 });
  await expect(page.locator("[data-scene-live] img")).toHaveCount(0);
});
