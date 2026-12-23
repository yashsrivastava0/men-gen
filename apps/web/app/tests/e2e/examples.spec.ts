import { expect, test } from "@playwright/test";

test("someone who came by a link learns what an example is, and goes through it to their own", async ({
  page,
}) => {
  await page.goto("/examples/yoga-studio?tod=day");
  const strip = page.getByRole("complementary", { name: "About this example" });
  await expect(strip).toContainText("An example.");
  await strip.getByRole("button", { name: "Whose words are these?" }).click();
  await expect(page.getByText("not a customer's project")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("not a customer's project")).toBeHidden();
  for (const step of ["Brief", "Research", "Plan", "Build"]) {
    await strip.getByRole("link", { name: step }).click();
    await expect(page).toHaveURL(new RegExp(`/examples/yoga-studio/${step.toLowerCase()}`));
  }
  await strip.getByRole("link", { name: "Describe your app" }).click();
  await expect(page.getByRole("textbox", { name: "Describe your app" })).toBeFocused();
});
