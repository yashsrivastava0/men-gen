import { test as base, expect, type Page } from "@playwright/test";
import { type StandIn, standIn } from "../stand-in";
import { IDEA } from "../stand-in/compass";
import { BOOK } from "../stand-in/runs";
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

async function toTheResearch(page: Page) {
  await start(page);
  await decideTheRest(page);
  await approveTheBrief(page);
  await expect(page).toHaveURL(/\/research(\?|$)/);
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
  // what builds the app: the folder of the plan and the command, to copy
  const next = page.getByRole("region", { name: "What happens now" });
  await expect(next).toContainText(`cd harness && LLM_MODE=live node src/cli/main.ts build '${BOOK}'`);
  await expect(next.getByRole("button", { name: "Copy: The folder of your plan" })).toBeVisible();
  await expect(next).not.toContainText("not connected");
  // each approval left this page once, and so did each start
  expect([agents.compass.times(/\/gate$/), agents.spec.times(/\/g2$/)]).toEqual([2, 1]);
  expect([agents.research.times(/\/runs$/), agents.spec.times(/\/api\/runs$/)]).toEqual([1, 1]);
  expect(problems).toEqual([]);
});

test("an old plan is not approved: the page shows the new one and asks again", async ({ page, agents }) => {
  test.setTimeout(90_000);
  await toTheResearch(page);
  await toThePlan(page);
  // somebody else had the plan written again
  agents.spec.writeAgain();
  await button(page, "Approve the plan").click();
  await expect(
    page.getByText(/^This plan changed while you were reading, so nothing is approved/),
  ).toBeVisible();
  expect(agents.spec.times(/\/g2$/)).toBe(1);
  await button(page, "Approve the plan").click();
  await expect(conversation(page).getByText("Plan version 2 approved and saved.")).toBeVisible();
  expect(agents.spec.times(/\/g2$/)).toBe(2);
});

test("an agent that goes away: the page says so, and goes on by itself when it is back", async ({
  page,
  agents,
}) => {
  test.setTimeout(90_000);
  agents.research.pace = 400;
  await toTheResearch(page);
  agents.research.goAway();
  await expect(page.getByText("Mobigen is not answering")).toBeVisible();
  agents.research.pace = 10;
  agents.research.comeBack();
  await expect(page.getByText("Mobigen is not answering")).toHaveCount(0);
  await expect(button(page, "Write my plan")).toBeVisible();
  expect(agents.research.times(/\/runs$/)).toBe(1);
});

test("without Research on this computer the plan is written from the Brief, and the page says so", async ({
  page,
  agents,
}) => {
  test.setTimeout(90_000);
  agents.research.goAway();
  await start(page);
  await decideTheRest(page);
  await approveTheBrief(page);
  await expect(page.getByRole("heading", { level: 1, name: "First version, or later?" })).toBeVisible();
  await expect(conversation(page).getByText(/Research is not connected on this computer/)).toBeVisible();
  expect(agents.spec.times(/\/api\/runs$/)).toBe(1);
});

test("the person can leave the research out while it is going on", async ({ page, agents }) => {
  test.setTimeout(90_000);
  agents.research.pace = 400;
  await toTheResearch(page);
  await button(page, "Stop").click();
  await toThePlan(page);
  expect(agents.research.times(/\/skip$/)).toBe(1);
});

test("research that failed is started again, and the plan can use it", async ({ page, agents }) => {
  test.setTimeout(90_000);
  agents.research.failsWith = "interrupted";
  await toTheResearch(page);
  await expect(button(page, "Write the plan without it")).toBeVisible();
  await button(page, "Try again").click();
  await expect(page.getByRole("heading", { name: "What apps like yours also have" })).toBeVisible();
  expect(agents.research.times(/\/runs$/)).toBe(2);
  await toThePlan(page);
});

test("a refresh in the middle of the work tells the same story again, and starts nothing twice", async ({
  page,
  agents,
}) => {
  test.setTimeout(90_000);
  agents.compass.thinks = 1200;
  await start(page);
  await page.reload();
  await expect(question(page).getByText("Question 1 of about 7")).toBeVisible();
  await decideTheRest(page);
  await page.reload();
  // nobody is taken away from where they were: the page only says that the Brief is there. On a busy computer
  // the page may have gone on to the Brief before the refresh, and then it opens there again.
  const waiting = page.getByRole("link", { name: /Your Brief is waiting for you/ });
  await expect(waiting.or(button(page, /^Approve the Brief/)).first()).toBeVisible();
  if (await waiting.isVisible()) await waiting.click();
  await approveTheBrief(page);
  agents.research.pace = 250;
  await expect(page).toHaveURL(/\/research(\?|$)/);
  await page.reload();
  agents.research.pace = 10;
  await toThePlan(page);
  await page.reload();
  await expect(button(page, "Approve the plan")).toBeEnabled();
  expect([agents.research.times(/\/runs$/), agents.spec.times(/\/api\/runs$/)]).toEqual([1, 1]);
  // what is not confirmed yet is sent again under the same name; an approval never is
  expect(agents.compass.times(/\/gate$/)).toBe(2);
});
