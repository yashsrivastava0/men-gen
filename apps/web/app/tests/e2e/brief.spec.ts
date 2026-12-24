import { readFile } from "node:fs/promises";
import { expect, type Page, test } from "@playwright/test";
import { NIGHT, openAt, pageProblems, seriousA11y } from "./help";

// The Brief: a document people read, correct and approve.

const paper = (page: Page) => page.getByRole("article");
// the document has a part "What we assumed" of its own
const checks = (page: Page) => page.locator("section[aria-labelledby=please-check]");
const line = (page: Page, id: string) => page.locator(`[id="line-${id}"]`);

test("every line says where it came from, and the person's own words are one tap away", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  await expect(paper(page).getByRole("heading", { level: 1 })).toHaveText("Sunrise Yoga");
  const earns = line(page, "idea.4");
  const mark = earns.getByRole("button", { name: "You said: How the studio earns" });
  await expect(mark).toHaveAttribute("aria-expanded", "false");
  await mark.click();
  await expect(mark).toHaveAttribute("aria-expanded", "true");
  await expect(earns.getByText("a monthly unlimited pass for regulars", { exact: true })).toBeVisible();
});

test("the counts pick out the lines from one source", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  const sources = page.getByRole("group", { name: "Show only the lines that came from" });
  await sources.getByRole("button", { name: /We assumed/ }).click();
  await expect(paper(page).getByRole("status")).toContainText("Only the 9 lines marked “We assumed”.");
  await expect(line(page, "idea.4")).toHaveCount(0);
  await expect(paper(page).getByText("One app for everyone: members, staff and instructors")).toBeVisible();
  await paper(page).getByRole("button", { name: "Show everything" }).click();
  await expect(line(page, "idea.4")).toBeVisible();
});

test("a line is changed where it stands, with the keyboard, and can be put back", async ({ page }) => {
  const problems = pageProblems(page);
  await openAt(page, "yoga-studio", "brief");
  const earns = line(page, "idea.4");
  const mark = earns.getByRole("button", { name: "You said: How the studio earns" });
  await mark.focus();
  await page.keyboard.press("Enter");
  await earns.getByRole("button", { name: "Change", exact: true }).press("Enter");
  const box = earns.getByRole("textbox", { name: "How the studio earns" });
  await expect(box).toBeFocused();

  // Escape leaves everything as it was, and the focus where it came from
  await box.fill("Nothing");
  await box.press("Escape");
  await expect(mark).toBeFocused();
  await expect(earns).toContainText("Packs of classes, and a monthly unlimited pass for regulars");

  await earns.getByRole("button", { name: "Change", exact: true }).press("Enter");
  await box.fill("Packs of classes only");
  await box.press("Enter");
  await expect(earns.getByText("Changed", { exact: true })).toBeVisible();
  await expect(earns.getByText(/^Before: Packs of classes, and a monthly/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Approve the Brief version 2/ })).toBeEnabled();

  // what changed is known from the project itself, also by a page that was not there when it happened
  await page.reload();
  await expect(earns.getByText(/^Before: Packs of classes, and a monthly/)).toBeVisible();
  await paper(page).getByRole("button", { name: "Version 2" }).click();
  const versions = page.getByRole("dialog");
  await expect(versions.getByText(/^Before: Packs of classes, and a monthly/)).toBeVisible();
  await versions.getByRole("button", { name: "How the studio earns" }).click();
  await expect(versions).toBeHidden();

  await earns.getByRole("button", { name: "Undo" }).click();
  await expect(earns).toContainText("Packs of classes, and a monthly unlimited pass for regulars");
  await expect(earns.getByText("Put back")).toBeVisible();
  expect(problems).toEqual([]);
});

test("what we assumed is judged one by one, and the next one opens by itself", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  const list = checks(page);
  await expect(list.getByText("0 of 4 checked")).toBeVisible();
  const first = list.getByRole("listitem").filter({ hasText: "One app for everyone" });
  await expect(first.getByText("Two apps would mean two designs")).toBeVisible();
  await first.getByRole("button", { name: "Keep" }).click();
  await expect(first).toContainText("Kept");
  const second = list.getByRole("button", { name: /People sign in with their mobile number/ });
  await expect(second).toHaveAttribute("aria-expanded", "true");
  await expect(second).toBeFocused();

  const signIn = list.getByRole("listitem").filter({ hasText: "People sign in" });
  await signIn.getByRole("button", { name: "Change" }).click();
  await signIn.getByRole("textbox", { name: "What it should be" }).fill("People sign in by email");
  await page.keyboard.press("Enter");
  await expect(list.getByText("2 of 4 checked")).toBeVisible();
  await expect(paper(page).getByText("People sign in by email")).toBeVisible();

  await list.getByRole("button", { name: "Keep them all" }).click();
  await expect(list.getByText("All checked")).toBeVisible();
  await expect(page.getByText(/^2 things not checked yet; they stay as they are\./)).toBeVisible();
});

test("marked words can be asked about", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  await line(page, "idea.3").getByText("One studio in Indiranagar, Bengaluru").dblclick();
  // every folded line has a button of this name too; this is the one at the marked words
  await page.locator("[data-marked-words]").getByRole("button", { name: "Ask about this" }).click();
  await expect(page.getByRole("region", { name: "Conversation" }).getByRole("textbox")).toBeFocused();
  await expect(page.getByRole("region", { name: "Conversation" }).getByText(/^About “/)).toBeVisible();
});

test("the answers are on the page while the Brief is written, and in the document after", async ({
  page,
}) => {
  await openAt(page, "yoga-studio", "questions");
  const question = page.getByRole("region", { name: "Question", exact: true });
  await question.getByRole("button", { name: "Decide the rest for me" }).click();
  await question.getByRole("button", { name: "Yes, decide the rest" }).click();
  await expect(page).toHaveURL(/\/brief/);
  await expect(paper(page).getByText("and what we chose where you left it to us")).toBeVisible();
  await expect(paper(page).getByRole("definition").first()).toBeVisible();
  await expect(paper(page).getByRole("heading", { level: 2 })).toHaveCount(0);
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(paper(page).getByRole("heading", { level: 2, name: "The idea" })).toBeVisible();
  await expect(paper(page).getByText(/^This is what you told us/)).toHaveCount(0);
});

test("the Brief can be saved as a file at any time", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief");
  const waiting = page.waitForEvent("download");
  await paper(page).getByRole("button", { name: "Download" }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toBe("sunrise-yoga-brief-v1.md");
  const text = await readFile(await file.path(), "utf8");
  expect(text).toContain("# Sunrise Yoga");
  expect(text).toContain("not approved yet");
});

test("an approved Brief has its stamp on the paper and does not change any more", async ({ page }) => {
  await openAt(page, "yoga-studio", "research", { step: "brief" });
  await expect(paper(page).getByText("Brief approved")).toBeVisible();
  await expect(paper(page).getByRole("button", { name: /^Change: / })).toHaveCount(0);
  await expect(checks(page).getByText("The Brief was approved with these.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep", exact: true })).toHaveCount(0);
});

test.describe("beside the phone", () => {
  test.use({ viewport: { width: 1528, height: 732 } });

  test("a screen pointed at shows on the phone", async ({ page }) => {
    await openAt(page, "yoga-studio", "brief");
    const screen = paper(page).getByRole("button", { name: "Enter your code" });
    await screen.scrollIntoViewIfNeeded();
    await screen.hover();
    await expect(screen).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Type the code from the message")).toBeVisible();
  });
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the checks open above the approval, and a screen opens in a quick look", async ({ page }) => {
    await openAt(page, "yoga-studio", "brief");
    // nothing on the paper is cut off at its edge
    const sources = paper(page).getByRole("group", { name: "Show only the lines that came from" });
    for (const one of await sources.getByRole("button").all()) await expect(one).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: "Please check 4 things" }).tap();
    await checks(page).getByRole("button", { name: "Keep", exact: true }).first().tap();
    await expect(page.getByRole("button", { name: "Please check 3 things" })).toBeVisible();
    await page.getByRole("button", { name: "Please check 3 things" }).tap();

    const screen = paper(page).getByRole("button", { name: "Enter your code" });
    await screen.scrollIntoViewIfNeeded();
    await screen.tap();
    const look = page.getByRole("dialog", { name: "Enter your code" });
    await expect(look).toBeVisible();
    await look.getByRole("button", { name: "The next screen" }).tap();
    await expect(page.getByRole("dialog", { name: "Enter your code" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("the opened parts of the Brief have no serious accessibility problems at night", async ({ page }) => {
  await openAt(page, "yoga-studio", "brief", { query: NIGHT });
  await line(page, "idea.4").getByRole("button", { name: "You said: How the studio earns" }).click();
  await checks(page)
    .getByRole("button", { name: /smaller ones/ })
    .click();
  await page.waitForTimeout(600);
  expect(await seriousA11y(page)).toEqual([]);
});
