import { expect, type Page, test } from "@playwright/test";
import { DAY, NIGHT, openAt, pageProblems, seed, seriousA11y } from "./help";

// Step 5: the code as it is written, the app on the phone to try, the yes to how it looks, the data on the
// phone's back, the tests.

// wide enough for the list of files to stand beside the code
test.use({ viewport: { width: 1528, height: 732 } });

const code = (page: Page) => page.getByRole("region", { name: "Code", exact: true });
const files = (page: Page) => page.getByRole("navigation", { name: "Files" });
const phone = (page: Page) => page.locator("[data-phone] figure");
const conversation = (page: Page) => page.getByRole("region", { name: "Conversation" });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
/** From the app to its code. */
const openCode = (page: Page) => page.getByRole("button", { name: "Code", exact: true }).click();
/** A part of the app on the phone that can be tapped. */
const part = (page: Page, name: string | RegExp) => phone(page).getByRole("button", { name });

test("the files are written one by one; a finished file can be read meanwhile", async ({ page }) => {
  const problems = pageProblems(page);
  await openAt(page, "table-ordering", "plan");
  await button(page, "Approve the plan").click();
  await expect(page).toHaveURL(/\/build(\?|$)/);
  await expect(conversation(page).getByText("This is an example build")).toBeVisible();
  await expect(phone(page)).toHaveAccessibleName(/Menu, not written yet/);

  // text arrives in the open file, and the list follows it
  await expect(files(page).locator("[data-writing]")).toContainText("theme.ts", { timeout: 20_000 });
  await expect(code(page).locator(".cm-content")).toContainText("export const colour");
  await expect(code(page).getByText(/of 30 files written/)).toBeVisible();

  // another file stays open while the writing goes on, and there is a way back
  await files(page).getByRole("button", { name: "package.json" }).click();
  await expect(code(page).locator(".cm-content")).toContainText("garden-kitchen");
  await button(page, "Go to the file being written").click();
  await expect(code(page).locator(".cm-content")).not.toContainText("garden-kitchen");

  // the rest at once: the app is there to try, and nothing more happens without a yes
  await button(page, "Skip").click();
  await expect(button(page, /^Approve how it looks/)).toBeVisible();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Menu");
  expect(problems).toEqual([]);
});

test("the app can be used: through its own buttons, as the plan has them", async ({ page }) => {
  await openAt(page, "table-ordering", "build");
  await part(page, /Tomato basil pasta/).click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Dish");
  await part(page, "Bill")
    .or(part(page, /opens Menu|Open Menu/))
    .first()
    .click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Menu");

  // the bill is the screen from the homepage; its lines are one tap away
  await part(page, "Bill").click();
  await expect(phone(page).getByText("Table 12").last()).toBeVisible();
  await expect(phone(page).getByRole("img", { name: /Pappardelle/ })).toBeVisible();
  await part(page, "2 dishes").click();
  await expect(phone(page).getByText("$27.50").first()).toBeVisible();
  await part(page, /Split the bill/).click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Split the bill");
  // a choice inside the app stays
  await part(page, "3 people").click();
  await expect(part(page, "3 people")).toHaveAttribute("aria-pressed", "true");
  await part(page, /Pay my part/).click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Pay");
});

test("any screen can be opened and seen in other situations", async ({ page }) => {
  await openAt(page, "table-ordering", "build");
  await conversation(page).getByRole("button", { name: "Orders", exact: true }).click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Orders");
  await expect(page.getByRole("complementary", { name: "The plan for Orders" })).toBeVisible();

  const situations = page.getByRole("group", { name: "Show this screen" });
  await situations.getByRole("button", { name: "No signal" }).click();
  await expect(phone(page).getByText(/No connection/)).toBeVisible();
  await situations.getByRole("button", { name: "Nothing there" }).click();
  await expect(phone(page).getByText("Nothing here yet.")).toBeVisible();
  await situations.getByRole("button", { name: "As usual" }).click();
  await expect(phone(page).getByText("Nothing here yet.")).toHaveCount(0);

  await button(page, "The next screen").click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Order details");
  // a wish for this screen starts in the chat
  await button(page, "Change something here").click();
  await expect(conversation(page).getByText('The screen "Order details"')).toBeVisible();
});

test("a yes to the look builds the data on the phone's back; the app stays usable; then the tests", async ({
  page,
}) => {
  const problems = pageProblems(page);
  await openAt(page, "table-ordering", "build");
  await button(page, /^Approve how it looks/).click();
  await expect(conversation(page).getByText("You approved the look.")).toBeVisible();
  await expect(page.getByText("What Garden Kitchen remembers")).toBeVisible();
  // the tables come from the database file as it is written
  await expect(page.locator(".phone-back").getByText("Orders", { exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await button(page, "Turn to the app").click();
  await part(page, "Order").click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Your order");
  await button(page, "See the data").click();
  await expect(button(page, "Turn to the app")).toBeVisible();

  await button(page, "Skip").click();
  await expect(page.getByRole("region", { name: "Finished" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("region", { name: "Finished" })).toContainText("files30");
  // it never claims that somebody's app is ready
  await expect(page.getByText(/your app is ready/i)).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("a finished example can be looked through without signing in, and has nothing to approve", async ({
  page,
}) => {
  await page.goto(`/examples/table-ordering/build?${DAY}`);
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Menu");
  await expect(button(page, /^Approve/)).toHaveCount(0);
  // the code that opens is the code of the screen on the phone, and follows it
  await openCode(page);
  await expect(code(page).locator(".cm-content")).toContainText("Tonight's menu");
  await conversation(page).getByRole("button", { name: "Bill", exact: true }).click();
  await expect(code(page).locator(".cm-content")).toContainText("TableBill");
  await files(page).getByRole("button", { name: "tables.sql" }).click();
  await expect(code(page).locator(".cm-content")).toContainText("create table");
});

test("a project without a builder says so, and shows where to see one", async ({ page }) => {
  await openAt(page, "clinic-appointments", "plan");
  await button(page, "Approve the plan").click();
  await expect(page.getByRole("region", { name: "What happens now" })).toContainText(
    "The builder is not connected yet",
  );
  // nothing was built, so the step is not ticked off
  const steps = page.getByRole("navigation", { name: "Steps" });
  await expect(steps.getByRole("link", { name: "Build" })).toContainText("5");
  await expect(steps.getByRole("link", { name: "Plan" })).not.toContainText("4");
  await page.getByRole("link", { name: "See an example being built" }).click();
  await expect(page).toHaveURL(/\/examples\/table-ordering\/build/);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the app comes first, the code is one tap away, and nothing is wider than the screen", async ({
    page,
  }) => {
    await openAt(page, "table-ordering", "build");
    await part(page, "Bill").click();
    await expect(part(page, "Pay bill")).toBeVisible();
    await openCode(page);
    await code(page)
      .getByRole("button", { name: /\.\w+$/ })
      .click();
    const sheet = page.getByRole("dialog", { name: "Files" });
    await sheet.getByRole("button", { name: "bill.tsx" }).click();
    await expect(sheet).toBeHidden();
    await expect(code(page).locator(".cm-content")).toContainText("TableBill");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(button(page, /^Approve how it looks/)).toBeInViewport({ ratio: 1 });
  });
});

test.describe("on a tablet", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  test("one bar on top that stays, and the phone fills the stage", async ({ page }) => {
    await openAt(page, "table-ordering", "build");
    const what = page.getByRole("group", { name: "What to look at" });
    await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Menu");
    await expect(page.getByRole("complementary", { name: "The plan for Menu" })).toBeInViewport({ ratio: 1 });
    expect((await phone(page).boundingBox())?.height).toBeGreaterThan(780);
    const before = await what.boundingBox();
    await openCode(page);
    await expect(code(page).locator(".cm-content")).toContainText("Tonight's menu");
    expect(await what.boundingBox()).toEqual(before);
    // the same bar goes through the screens, and the code goes along
    await button(page, "The next screen").click();
    await expect(code(page).getByText("Dish details", { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(820);
  });

  test("without a builder both the phone and the words are on the stage", async ({ page }) => {
    await openAt(page, "yoga-studio", "build");
    await expect(page.getByRole("region", { name: "What happens now" })).toBeInViewport({ ratio: 1 });
    await expect(phone(page)).toBeInViewport({ ratio: 1 });
  });
});

test("with less motion the sketch simply gives way, and the phone turns at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAt(page, "table-ordering", "plan");
  await button(page, "Approve the plan").click();
  await button(page, "Skip").click();
  await expect(phone(page)).toHaveAccessibleName("Garden Kitchen: Menu");
  await expect(phone(page).getByText("Harvest bowl")).toBeVisible();
  await button(page, /^Approve how it looks/).click();
  await expect(page.getByText("What Garden Kitchen remembers")).toBeVisible();
});

test("a refresh in the middle of the writing goes on where it was", async ({ page }) => {
  await openAt(page, "table-ordering", "plan");
  await button(page, "Approve the plan").click();
  await expect(files(page).locator("[data-writing]")).toContainText("ui.tsx", { timeout: 25_000 });
  await page.reload();
  await expect(files(page).getByRole("button", { name: "theme.ts" })).toBeEnabled();
  await expect(files(page).locator("[data-writing]")).toHaveCount(1);
});

for (const [light, query] of [
  ["day", DAY],
  ["night", NIGHT],
] as const) {
  test(`no serious accessibility problem while trying, writing and turned around, by ${light}`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await seed(page);
    await openAt(page, "table-ordering", "build", { query });
    await expect(button(page, /^Approve how it looks/)).toBeVisible();
    expect(await seriousA11y(page)).toEqual([]);
    await openCode(page);
    await expect(code(page).locator(".cm-content")).toBeVisible();
    await page.waitForTimeout(700); // the panel has arrived
    expect(await seriousA11y(page)).toEqual([]);
    await button(page, /^Approve how it looks/).click();
    await expect(button(page, "Turn to the app")).toBeVisible();
    await page.waitForTimeout(1300); // the phone has turned
    expect(await seriousA11y(page)).toEqual([]);
  });
}
