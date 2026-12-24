import { expect, type Page, test } from "@playwright/test";
import { DAY, openAt, pageProblems, savedAt, seed, startWith } from "./help";

// Step 1 and the conversation of every step: one question at a time, by keys, taps or all at once; what is
// picked shows at once; everything said can be put right until the Brief is approved.

test.use({ viewport: { width: 1528, height: 732 } });

const question = (page: Page) => page.getByRole("region", { name: "Question", exact: true });
const conversation = (page: Page) => page.getByRole("region", { name: "Conversation" });
const soFar = (page: Page) => page.getByRole("region", { name: "Your app so far" });
const phone = (page: Page) => page.locator("[data-phone] figure");
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
/** The text box of the conversation; its name says what can be done with it in that step. */
const chatBox = (page: Page) => page.getByRole("textbox", { name: /^Ask / });

/** An answer to pick. "You decide" repeats the names of the answers, so they are not found by name. */
const answer = (page: Page, text: string) => page.locator("[data-answer]").filter({ hasText: text });

/** Opens an example at its first question. */
async function openQuestions(page: Page, slug: string) {
  await openAt(page, slug, "questions");
  // a number is promised only up to eight
  await expect(question(page).getByText(/^Question 1( of about \d)?$/)).toBeVisible();
}

/** Sends the group on the card with what we would choose for its blank questions. */
async function sendGroup(page: Page) {
  while (!(await button(page, /^(Skip and send|Send answers)$/).isVisible()))
    await question(page)
      .getByRole("button", { name: /^(Skip|Next)$/ })
      .click();
  await button(page, /^(Skip and send|Send answers)$/).click();
}

test("no size to choose: the idea is read and the first question comes", async ({ page }) => {
  const problems = pageProblems(page);
  await startWith(page, "An app for my bakery");
  await expect(question(page).getByText(/^Question 1 of about/)).toBeVisible();
  await expect(page.getByText(/How big is your app/)).toHaveCount(0);
  expect(problems).toEqual([]);
});

/** The new talk, in the restaurant example: the feature card, the look and the page to approve. */
async function toTheFeatures(page: Page) {
  await openQuestions(page, "table-ordering");
  await sendGroup(page);
  await expect(question(page).getByText("What can guests do in the first version?")).toBeVisible();
}

test("the feature card, the look and the approval page", async ({ page }) => {
  const problems = pageProblems(page);
  await toTheFeatures(page);
  await expect(question(page).getByText("5 in the first version, 2 later, 2 no")).toBeVisible();
  const tip = question(page).getByRole("group", { name: "Leave a tip" });
  await expect(tip.getByRole("radio", { name: "No" })).toBeChecked();
  await tip.getByRole("radio", { name: "No" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(tip.getByRole("radio", { name: "Later" })).toBeChecked();
  await sendGroup(page);
  await expect(question(page).getByText("What matters most on a busy night?")).toBeVisible();
  await sendGroup(page);

  await expect(question(page).getByText("About the look, 1 of 3")).toBeVisible();
  await answer(page, "Bistro").click();
  await button(page, "Next").click();
  await button(page, "Show me others").click();
  await expect(answer(page, "Plum")).toBeVisible();
  await answer(page, "Plum").click();
  await sendGroup(page);

  await expect(page).toHaveURL(/\/brief(\?|$)/);
  await button(page, "Skip").click();
  const approval = page.getByRole("region", { name: "Your app, to approve" });
  await expect(approval.getByRole("heading", { level: 2, name: "Please check these" })).toBeVisible();
  const second = approval.getByRole("button", { name: "Guests pay before the kitchen starts" });
  await second.click();
  await expect(second).toHaveAttribute("aria-pressed", "true");
  await approval.getByRole("button", { name: "Read the full document" }).click();
  await expect(
    page.getByRole("dialog", { name: "The full document" }).getByRole("heading").nth(1),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Approve the Brief").click();
  await expect(page).toHaveURL(/\/research(\?|$)/);
  expect(problems).toEqual([]);
});

test("a whole group by keyboard: the numbers pick, Enter goes on, and typing is only typing", async ({
  page,
}) => {
  await openQuestions(page, "yoga-studio");
  const pack = answer(page, "Buy a pack of classes");
  // blank is a skip, and the button says so
  await expect(question(page).getByRole("button", { name: "Skip", exact: true })).toBeVisible();
  await page.keyboard.press("1");
  await expect(pack).toHaveAttribute("aria-pressed", "true");
  await expect(question(page).getByRole("button", { name: "Next" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(answer(page, "Join a weekly")).toBeFocused();

  // from the picked answer Enter goes on, and the next question has the focus
  await page.keyboard.press("ArrowUp");
  await expect(pack).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(question(page).getByText("Question 2 of about 7")).toBeVisible();
  const field = question(page).getByRole("textbox", { name: /Where will Sunrise Yoga run/ });
  await expect(field).toBeFocused();
  await page.keyboard.type("1 studio, 2 rooms");
  await expect(field).toHaveValue("1 studio, 2 rooms");
  await page.keyboard.press("Enter");
  await expect(question(page).getByText("Question 3 of about 7")).toBeVisible();
  await expect(
    question(page).getByRole("textbox", { name: /When a member books a yoga class/ }),
  ).toBeFocused();
});

test("an answer shows on the phone and in the list the moment it is picked", async ({ page }) => {
  await openQuestions(page, "yoga-studio");
  const line = soFar(page).getByRole("button", { name: /^Members buy/ });
  await expect(line).toHaveAccessibleName(/Still to decide/);
  await expect(phone(page).getByText("Weekly timetable")).toBeVisible();
  await answer(page, "Join a weekly").click();
  await expect(line).toHaveAccessibleName(/weekly or monthly plan.*not sent yet/i);
  await expect(phone(page).getByText("Your pack")).toBeVisible();
  // taken back, it is open again
  await answer(page, "Join a weekly").click();
  await expect(line).toHaveAccessibleName(/Still to decide/);
});

test("deciding the rest says first what will happen, and can be taken back", async ({ page }) => {
  await openQuestions(page, "yoga-studio");
  await button(page, "Decide the rest for me").click();
  await expect(question(page).getByRole("heading", { name: "Shall we decide the rest?" })).toBeFocused();
  await expect(question(page).getByText("We answer the questions that are left, about 7.")).toBeVisible();
  await expect(question(page).getByText(/Your Brief comes next/)).toBeVisible();
  await button(page, "Go back").click();
  await expect(question(page).getByText("Question 1 of about 7")).toBeVisible();
  await button(page, "Decide the rest for me").click();
  await button(page, "Yes, decide the rest").click();
  await expect(page).toHaveURL(/\/brief(\?|$)/);
});

test("all questions of a group at once, with the same answers and one button", async ({ page }) => {
  await openQuestions(page, "yoga-studio");
  await page.keyboard.press("1");
  await button(page, "Show all 3 questions").click();
  const all = page.getByRole("region", { name: "3 questions, in any order" });
  await expect(answer(page, "Buy a pack of classes")).toHaveAttribute("aria-pressed", "true");
  await expect(all.getByText("1 of 3 answered")).toBeVisible();
  await all.getByRole("textbox", { name: /Where will Sunrise Yoga run/ }).fill("Only Indiranagar");
  await expect(all.getByText("2 of 3 answered")).toBeVisible();
  await all.getByRole("button", { name: "Send answers" }).click();
  const sent = conversation(page).getByRole("region", { name: /^Your answers: Paying for yoga classes/ });
  await expect(sent.getByText("Only Indiranagar")).toBeAttached();
  // someone who is quick stays quick: the next group is open as a whole too, until they say otherwise
  await expect(page.getByRole("region", { name: "2 questions, in any order" })).toBeVisible();
  await button(page, "One at a time").click();
  await expect(question(page).getByText("Question 4 of about 7")).toBeVisible();
});

test("what we understood can be put right, and the new name is used at once", async ({ page }) => {
  await openQuestions(page, "yoga-studio");
  // on a low screen it folds over the question, a moment after the page is there
  const check = button(page, /I understood:.*Check/);
  const correct = button(page, /Sunrise Yoga\s*, correct this/);
  await expect(async () => {
    if (await check.isVisible()) await check.click();
    await correct.click({ timeout: 1000 });
  }).toPass();
  const name = conversation(page).getByRole("textbox", { name: "Working name" });
  await expect(name).toBeFocused();
  await name.fill("Morning Yoga");
  await page.keyboard.press("Enter");
  await expect(button(page, /Morning Yoga\s*, correct this/)).toBeFocused();
  await expect(page.getByRole("banner").getByText("Morning Yoga")).toBeVisible();
  await expect(soFar(page).getByText("Morning Yoga")).toBeVisible();
});

test("a sent answer can be changed where it stands, until the Brief is approved", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  await conversation(page)
    .getByRole("button", { name: /^Questions/ })
    .click();
  await conversation(page)
    .getByRole("button", { name: /Members buy.*change this answer/ })
    .click();
  const answers = conversation(page).getByRole("region", { name: /Paying for yoga classes/ });
  await answers.getByRole("button", { name: /Pay for each class/ }).click();
  await answers.getByRole("button", { name: "Save" }).click();
  await expect(answers.getByRole("button", { name: /Pay for each class.*change this answer/ })).toBeVisible();

  // afterwards the lines are only read, and the page says why
  await openAt(page, "yoga-studio", "research");
  await conversation(page)
    .getByRole("button", { name: /^Questions/ })
    .click();
  await expect(conversation(page).getByText(/You approved the Brief, so these answers stay/)).toBeVisible();
  await expect(button(page, /change this answer/)).toHaveCount(0);
});

test("a ranking: taps number the answers, and the buttons move them", async ({ page }) => {
  await openQuestions(page, "yoga-studio");
  await sendGroup(page);
  await expect(question(page).getByText("Question 4 of about 7")).toBeVisible();
  await sendGroup(page);
  await expect(question(page).getByText("Question 6 of about 7")).toBeVisible();
  await question(page).getByRole("button", { name: "Skip", exact: true }).click();
  const answers = question(page).locator("[data-answer]");
  await answer(page, "Reminders").click();
  await answer(page, "Class booking").click();
  await expect(answers.nth(0)).toHaveAccessibleName(/Reminders.*number 1/);
  await expect(answers.nth(1)).toHaveAccessibleName(/Class booking.*number 2/);
  await button(page, "Move Class booking up").click();
  await expect(answers.nth(0)).toHaveAccessibleName(/Class booking.*number 1/);
  await expect(question(page).getByRole("status")).toHaveText("Class booking is number 1 now.");
});

/** Types a message into a project whose page is still opening, Enter in the same moment as the last letter. */
async function typeWhileOpening(page: Page, delay = 0) {
  const saved = savedAt("table-ordering", "brief");
  await seed(page, saved);
  await page.goto(`/app/p/${saved.id}/brief?${DAY}`, { waitUntil: "commit" });
  await chatBox(page).pressSequentially("Split the bill by dish", { delay });
  await page.keyboard.press("Enter");
  await expect(conversation(page).getByText("Split the bill by dish", { exact: true })).toBeVisible();
  await expect(conversation(page).getByText(/^Noted\./)).toBeVisible();
  await expect(chatBox(page)).toHaveValue("");
}

test("a message sent while the page is still opening is not lost", async ({ page }) => {
  await typeWhileOpening(page);
});

for (const wait of [40, 150, 400])
  test(`nor when its first letters come before the font, ${wait} ms late`, async ({ page }) => {
    // Where scroll bars take room (Windows), React's page move notices the font and waits for it: the box
    // is on the page and is typed in, but its first effect has not run yet. Here every computer does so.
    await page.addInitScript(() => {
      const own = Object.getOwnPropertyDescriptor(Element.prototype, "clientHeight");
      Object.defineProperty(Element.prototype, "clientHeight", {
        ...own,
        get() {
          if (this === document.documentElement) document.body?.getBoundingClientRect();
          return own?.get?.call(this);
        },
      });
    });
    await page.route(/\.woff2/, async (route) => {
      await new Promise((go) => setTimeout(go, wait));
      await route.continue();
    });
    await typeWhileOpening(page, wait > 100 ? 12 : 0);
  });

test("the conversation keeps its place while the next step comes", async ({ page }) => {
  await openAt(page, "yoga-studio", "research");
  const said = page.getByRole("region", { name: "What was said" });
  await expect(button(page, "Write my plan")).toBeVisible();
  await said.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect.poll(() => said.evaluate((el) => el.scrollTop)).toBeGreaterThan(60);
  // where the newest stamp stands in every frame that is painted, until the step changes
  await said.evaluate((el) => {
    const stamp = el.querySelector("[data-said]");
    const seen: number[] = [];
    Object.assign(window, { seen });
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      if (!stamp?.isConnected) return;
      seen.push(Math.round(stamp.getBoundingClientRect().top));
      requestAnimationFrame(() => port2.postMessage(0));
    };
    port2.postMessage(0);
  });
  await button(page, "Write my plan").click();
  await expect(page).toHaveURL(/\/plan/);
  const seen = await page.evaluate(() => (window as unknown as { seen: number[] }).seen);
  expect(seen.length).toBeGreaterThan(2);
  expect(Math.max(...seen) - Math.min(...seen)).toBeLessThan(3);
});

test("in a low window the first suggestion has its buttons in sight", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 650 });
  await openAt(page, "yoga-studio", "research");
  const add = button(page, /^Add/).first();
  await expect(add).toBeVisible();
  // nothing lies over it, neither the button below nor the edge of the column
  await expect
    .poll(() =>
      add.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 2));
      }),
    )
    .toBe(true);
});

test("in every step the newest stamp comes before the step's own part, and talk after it", async ({
  page,
}) => {
  const places = () =>
    page.evaluate(() => {
      const said = [...document.querySelectorAll("section[aria-label='Conversation'] [data-said]")];
      const top = (el?: Element | null) => el?.getBoundingClientRect().top ?? Number.NaN;
      const has = (text: string) => said.find((e) => e.textContent?.includes(text));
      const part = [...document.querySelectorAll("section[aria-label='Conversation'] h2, h3")].find((h) =>
        /^How it looks/.test(h.textContent ?? ""),
      );
      return { stamp: top(has("Look approved")), part: top(part), talk: top(has("Larger buttons")) };
    });
  await openAt(page, "table-ordering", "build");
  await button(page, /^Approve how it looks/).click();
  await expect(conversation(page).getByText("Look approved")).toBeInViewport();
  await chatBox(page).fill("Larger buttons, please");
  await page.keyboard.press("Enter");
  await expect(conversation(page).getByText("Larger buttons, please")).toBeInViewport();
  const at = await places();
  expect(at.stamp).toBeLessThan(at.part);
  expect(at.part).toBeLessThan(at.talk);
});

test("someone who left while the idea was read finds what is new above the question", async ({ page }) => {
  const saved = savedAt("yoga-studio", "questions");
  const shift = Date.now() - 20 * 60_000 - saved.updatedAt;
  await seed(page, {
    ...saved,
    startedAt: saved.startedAt + shift,
    updatedAt: saved.updatedAt + shift,
    commands: saved.commands.map((c) => ({ ...c, at: c.at + shift })),
    seen: { seq: 2, at: saved.updatedAt + shift },
  });
  await page.goto(`/app/p/${saved.id}/questions?${DAY}`);
  const since = page.getByRole("region", { name: "Since you left" });
  await expect(since.getByText("3 new questions for you")).toBeInViewport({ ratio: 1 });
  await expect(question(page).getByText("Question 1 of about 7")).toBeVisible();
  await since.getByRole("button", { name: "Close" }).click();
  await expect(since).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });

  test("a keyboard never hides the field or the button", async ({ page }) => {
    await openQuestions(page, "produce-market");
    const field = question(page).getByRole("textbox", { name: "Something else" });
    await field.tap();
    await page.evaluate(() => {
      const view = window.visualViewport;
      if (!view) throw new Error("no visual viewport");
      Object.defineProperty(view, "height", { configurable: true, get: () => window.innerHeight - 330 });
      view.dispatchEvent(new Event("resize"));
    });
    await field.pressSequentially("Housing societies that buy together every weekend");
    const next = question(page).getByRole("button", { name: "Next" });
    await expect
      .poll(async () => {
        const [a, b] = [await field.boundingBox(), await next.boundingBox()];
        return a && b ? a.y + a.height <= b.y && b.y + b.height <= 700 - 330 : false;
      })
      .toBe(true);
  });

  test("the whole conversation is a sheet, and a reply arrives in sight", async ({ page }) => {
    await openQuestions(page, "yoga-studio");
    await button(page, "Ask or change anything").tap();
    const talk = page.getByRole("dialog", { name: "Questions" });
    await talk.getByRole("textbox").fill("Can people bring a friend?");
    await page.keyboard.press("Enter");
    await expect(talk.getByText("Noted. It goes into your Brief.")).toBeInViewport({ ratio: 1 });
  });

  test("the feature card fits the width, with all three choices", async ({ page }) => {
    await toTheFeatures(page);
    const split = question(page).getByRole("group", { name: "Split the bill" });
    await expect(split.getByRole("radio")).toHaveCount(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
