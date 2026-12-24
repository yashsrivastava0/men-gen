import { expect, type Page, test } from "@playwright/test";
import { DAY, NIGHT, openAt, pageProblems, seed, seriousA11y, startWith } from "./help";

// The page of one project: its steps, its addresses, and that nothing a person did is ever lost.
// What a single step shows is tested in that step's own file.

const question = (page: Page) => page.getByRole("region", { name: "Question", exact: true });
const conversation = (page: Page) => page.getByRole("region", { name: "Conversation" });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

/** We say first what that means; a second tap does it. */
async function decideTheRest(page: Page) {
  await question(page).getByRole("button", { name: "Decide the rest for me" }).click();
  await question(page).getByRole("button", { name: "Yes, decide the rest" }).click();
}

/** Answers the open question with its first option and goes on. Returns false after "Send answers". */
async function answerNext(page: Page): Promise<boolean> {
  await question(page).locator("fieldset button[aria-pressed]").first().click();
  const last = await question(page).getByRole("button", { name: "Send answers" }).isVisible();
  await question(page)
    .getByRole("button", { name: last ? "Send answers" : "Next" })
    .click();
  return !last;
}

test("from the first idea to the approved plan, with both approvals", async ({ page }) => {
  test.setTimeout(90_000);
  const problems = pageProblems(page);
  await startWith(page, "Let guests order dinner and pay from their table");
  await expect(
    conversation(page).getByText("Let guests order dinner and pay from their table"),
  ).toBeVisible();

  // the size comes first; then the idea is read and the questions begin
  await button(page, /^Small/).click();
  await button(page, "Skip").click();
  await expect(question(page).getByText("Question 1 of about 6")).toBeVisible();
  // whole where there is room for it, else as one line that opens
  await expect(
    conversation(page)
      .getByText(/^(Here is what I understood|I understood:)/)
      .filter({ visible: true }),
  ).toHaveCount(1);
  while (await answerNext(page));
  await decideTheRest(page);

  // the page goes along to the Brief by itself
  await expect(page).toHaveURL(/\/brief(\?|$)/);
  await button(page, "Skip").click();
  await expect(page.getByRole("article").getByRole("heading", { level: 1 })).toHaveText("Garden Kitchen");
  await button(page, "Approve the Brief").click();
  await expect(page).toHaveURL(/\/research(\?|$)/);
  await button(page, "Skip").click();
  await button(page, "Write my plan").click();
  await expect(page).toHaveURL(/\/plan(\?|$)/);
  await button(page, "Skip").click();
  await button(page, "Approve the plan").click();
  await expect(page).toHaveURL(/\/build(\?|$)/);
  await expect(conversation(page).getByText("Plan version 1 approved and saved.")).toBeVisible();
  expect(problems).toEqual([]);
});

test("an answer in the person's own words reaches the Brief", async ({ page }) => {
  await openAt(page, "table-ordering", "questions");
  await question(page).getByRole("textbox", { name: "Something else" }).fill("Guests and food critics");
  await decideTheRest(page);
  await expect(page).toHaveURL(/\/brief/);
  await button(page, "Skip").click();
  await expect(page.getByRole("article").getByText("Guests and food critics").first()).toBeVisible();
});

test("every step has an address; Back works; a step not reached yet opens where the project is", async ({
  page,
}) => {
  const { id } = await openAt(page, "clinic-appointments", "plan");
  await expect(page).toHaveURL(new RegExp(`/app/p/${id}/plan`));
  const steps = page.getByRole("navigation", { name: "Steps" });
  await steps.getByRole("link", { name: "Brief" }).click();
  await expect(page).toHaveURL(/\/brief(\?|$)/);
  await expect(page.getByRole("article").getByRole("heading", { level: 1 })).toBeVisible();
  await steps.getByRole("link", { name: "Research" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Research" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/brief(\?|$)/);
  // the build is locked: its button says why instead of leading there
  await expect(steps.getByRole("button", { name: "Build" })).toHaveAttribute("aria-disabled", "true");
  await page.goto(`/app/p/${id}/build?${DAY}`);
  await expect(page).toHaveURL(/\/plan(\?|$)/);
  // the older step names still work
  await page.goto(`/app/p/${id}/interview?${DAY}`);
  await expect(page).toHaveURL(/\/questions(\?|$)/);
});

// a laptop's window at 200 and at 400 per cent
for (const [width, height] of [
  [764, 366],
  [320, 256],
] as const) {
  test(`enlarged to ${width}x${height} the page scrolls to everything`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [place, action] of [
      ["brief", /^Approve the Brief/],
      ["plan", /^Approve the plan/],
    ] as const) {
      await openAt(page, "clinic-appointments", place);
      const stage = page.locator("main#stage");
      expect((await stage.boundingBox())?.height).toBeGreaterThan(400);
      await expect(stage.getByRole("heading").first()).toBeInViewport();
      const go = page.getByRole("button", { name: action });
      await go.scrollIntoViewIfNeeded();
      await expect(go).toBeInViewport({ ratio: 1 });
      const talk = page.getByRole("button", { name: /^Ask or change anything/ });
      await talk.scrollIntoViewIfNeeded();
      await expect(talk).toBeInViewport({ ratio: 1 });
    }
  });
}

test("a small phone is not a low window: the page itself does not scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openAt(page, "clinic-appointments", "brief");
  const tall = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(tall).toBe(640);
  await expect(page.getByRole("button", { name: /^Approve the Brief/ })).toBeInViewport({ ratio: 1 });
});

test("the button that led to a step is gone, so the step's heading has the focus", async ({ page }) => {
  test.setTimeout(90_000);
  await openAt(page, "clinic-appointments", "brief");
  await page.getByRole("button", { name: /^Approve the Brief/ }).click();
  await expect(page).toHaveURL(/\/research(\?|$)/);
  await expect(page.getByRole("heading", { level: 1, name: "Research" })).toBeFocused();
  await button(page, "Skip").click();
  await button(page, "Write my plan").click();
  await expect(page).toHaveURL(/\/plan(\?|$)/);
  // the heading of the wait gives way to the plan's own, long before the last screen is written
  await expect(page.getByRole("heading", { level: 1, name: /^\d+ screens$/ })).toBeFocused({
    timeout: 45_000,
  });
  // someone who came by a link keeps the focus where it is
  const back = page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: "Questions" });
  await back.click();
  await expect(page).toHaveURL(/\/questions(\?|$)/);
  await expect(back).toBeFocused();
});

test("a refresh keeps the place, the picked answers and the text not sent yet", async ({ page }) => {
  await openAt(page, "table-ordering", "questions");
  await question(page)
    .getByRole("button", { name: /Guests and waiters/ })
    .click();
  await question(page).getByRole("button", { name: "Next" }).click();
  await expect(question(page).getByText("Question 2 of about 6")).toBeVisible();
  await page.getByRole("textbox", { name: "Ask me anything, or add something" }).fill("We also do takeaway");
  await page.reload();
  await expect(question(page).getByText("Question 2 of about 6")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Ask me anything, or add something" })).toHaveValue(
    "We also do takeaway",
  );
  await question(page).getByRole("button", { name: "The question before" }).click();
  await expect(question(page).getByRole("button", { name: /Guests and waiters/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("someone who comes back sees what happened since they left", async ({ page }) => {
  // the Brief was approved and the page closed at once: the research went on by itself
  await openAt(page, "table-ordering", "research", { minutesAgo: 12, lastSeen: "brief" });
  const since = page.getByRole("region", { name: "Since you left" });
  await expect(since.getByRole("heading")).toHaveText(/^Since you left, 1[23] minutes ago$/);
  await expect(since.getByRole("listitem").first()).toBeVisible();
  await since.getByRole("button", { name: "Close" }).click();
  await expect(since).toHaveCount(0);
});

test("an unknown project is a friendly page with a way on", async ({ page }) => {
  await seed(page);
  await page.goto(`/app/p/does-not-exist?${DAY}`);
  await expect(page.getByRole("heading", { name: "We couldn't find that project" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to your projects" })).toHaveAttribute("href", "/app");
});

test("an example can be read from end to end without signing in, and nothing in it can be decided", async ({
  page,
}) => {
  await page.goto(`/examples/clinic-appointments?${DAY}`);
  await expect(page).toHaveURL(/\/examples\/clinic-appointments\/questions(\?|$)/);
  await expect(page.getByRole("link", { name: "Build yours" })).toBeVisible();
  for (const step of ["Brief", "Research", "Plan"]) {
    await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: step }).click();
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    await expect(button(page, /^Approve/)).toHaveCount(0);
  }
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the question is under the app, and the conversation is one tap away", async ({ page }) => {
    await openAt(page, "table-ordering", "questions");
    const phone = await page.locator("[data-phone]").boundingBox();
    const sheet = await question(page).boundingBox();
    if (!phone || !sheet) throw new Error("nothing to measure");
    expect(phone.y).toBeLessThan(sheet.y);
    expect(sheet.y + sheet.height).toBeLessThanOrEqual(844);
    // nothing makes the page wider than the window
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await button(page, "Ask or change anything").click();
    const talk = page.getByRole("dialog", { name: "Questions" });
    await expect(talk.getByText("Here is what I understood")).toBeVisible();
    await expect(talk.getByRole("textbox")).toBeVisible();
  });

  test("the steps are a list behind one button", async ({ page }) => {
    await openAt(page, "table-ordering", "brief");
    await button(page, /Step 2 of 5/).click();
    const steps = page.getByRole("dialog");
    await expect(steps.getByText("After you approve the Brief")).toBeVisible();
    await steps.getByRole("link", { name: /Questions/ }).click();
    await expect(page).toHaveURL(/\/questions(\?|$)/);
    await expect(steps).toBeHidden();
  });
});

for (const [light, query] of [
  ["day", DAY],
  ["night", NIGHT],
] as const) {
  test(`no step has serious accessibility problems by ${light}`, async ({ page }) => {
    test.setTimeout(60_000);
    for (const place of ["questions", "brief", "research", "plan", "build"] as const) {
      await openAt(page, "clinic-appointments", place, { query });
      await expect(page.getByRole("main").locator("*").first()).toBeAttached();
      await page.waitForTimeout(700); // the step has arrived: half-faded text has no contrast yet
      expect(await seriousA11y(page), place).toEqual([]);
    }
  });
}
