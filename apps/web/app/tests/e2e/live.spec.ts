import { test as base, expect, type Page } from "@playwright/test";
import { type StandIn, standIn } from "../stand-in";
import { IDEA } from "../stand-in/compass";
import { pageProblems, startWith } from "./help";

// A project with our agents instead of a recording. Each test has agents of its own that play saved practice
// runs behind the real proxy (tests/stand-in); no agent runs and nothing leaves this computer.

const test = base.extend<{ agents: StandIn }>({
  agents: async ({ baseURL }, use) => {
    const agents = await standIn(baseURL ?? "");
    await use(agents);
    await agents.stop();
  },
  context: async ({ browser, contextOptions, agents }, use) => {
    const context = await browser.newContext({ ...contextOptions, baseURL: agents.url });
    // a button that is not there is a fault, not something to wait for until the end
    context.setDefaultTimeout(15_000);
    await use(context);
    await context.close();
  },
});

const question = (page: Page) => page.getByRole("region", { name: "Question", exact: true });
const conversation = (page: Page) => page.getByRole("region", { name: "Conversation" });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

async function start(page: Page) {
  await startWith(page, IDEA);
  await button(page, /^Small/).click();
}

/** Compass keeps what it assumed in a new version, and wants that one approved. */
async function approveTheBrief(page: Page) {
  await expect(page).toHaveURL(/\/brief(\?|$)/);
  await button(page, "Approve the Brief").click();
  await expect(page.getByText(/Please look at version 10/)).toBeVisible();
  await button(page, "Approve the Brief").click();
}

async function decideTheRest(page: Page) {
  await question(page).getByRole("button", { name: "Decide the rest for me" }).click();
  await question(page).getByRole("button", { name: "Yes, decide the rest" }).click();
}

async function toThePlan(page: Page) {
  await button(page, "Write my plan").click();
  await expect(page.getByRole("heading", { level: 1, name: "First version, or later?" })).toBeVisible();
  await button(page, "Plan the first version").click();
  await expect(button(page, "Approve the plan")).toBeEnabled();
}

test("from an own idea to the approved plan, with what our agents say", async ({ page, agents }) => {
  test.setTimeout(90_000);
  const problems = pageProblems(page);
  await start(page);
  await expect(conversation(page).getByText(IDEA).first()).toBeVisible();
  // an answer picked, one typed and one left out, then the rest is ours
  await question(page).locator("fieldset button[aria-pressed]").first().click();
  await button(page, "Next").click();
  await question(page).getByRole("textbox").fill("Families and offices nearby");
  await button(page, "Next").click();
  await button(page, "Skip and send").click();
  await decideTheRest(page);
  await approveTheBrief(page);

  await expect(page).toHaveURL(/\/research(\?|$)/);
  await expect(page.getByRole("heading", { name: "What apps like yours also have" })).toBeVisible();
  await toThePlan(page);
  await expect(page).toHaveURL(/\/plan(\?|$)/);
  await button(page, "Approve the plan").click();
  await expect(conversation(page).getByText("Plan version 1 approved and saved.")).toBeVisible();
  // each approval left this page once, and so did each start
  expect([agents.compass.times(/\/gate$/), agents.spec.times(/\/g2$/)]).toEqual([2, 1]);
  expect([agents.research.times(/\/runs$/), agents.spec.times(/\/api\/runs$/)]).toEqual([1, 1]);
  expect(problems).toEqual([]);
});
