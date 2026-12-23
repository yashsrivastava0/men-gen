import { expect, type Page, test } from "@playwright/test";
import { NIGHT, openAt, pageProblems, seriousA11y } from "./help";

// The research: a board while it runs, a report when it is done, and what it changes in the app.

const found = (page: Page) => page.getByRole("region", { name: "What we found" });
const changes = (page: Page) => page.getByRole("region", { name: "What this changes in your app" });
const fact = (page: Page, id: string) => page.locator(`#fact-${id}`);
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });

test("it runs as a board with every topic in its place, and ends as a report", async ({ page }) => {
  test.setTimeout(60_000);
  const problems = pageProblems(page);
  await openAt(page, "produce-market", "brief");
  await button(page, /Approve the Brief/).click();
  await expect(page).toHaveURL(/\/research/);
  await expect(found(page).getByText("We are checking 14 topics on the web")).toBeVisible();

  // a finding arrives in its topic, and the topics have not moved
  const cells = page.locator(".research-cell");
  await expect(cells).toHaveCount(14);
  const place = async () => {
    const box = await cells.last().boundingBox();
    return box && [box.x, box.y, box.width, box.height].map(Math.round);
  };
  // they rise into their places first
  let before = await place();
  await expect(async () => {
    const last = before;
    before = await place();
    expect(before).toEqual(last);
  }).toPass({ intervals: [150] });
  const topic = found(page).getByRole("button", {
    name: /^Similar markets and their screens \d findings? so far/,
  });
  await expect(topic).toBeVisible();
  expect(await place()).toEqual(before);

  // someone reading a topic keeps it when the research ends
  await topic.click();
  const reading = page.getByRole("dialog", { name: "Similar markets and their screens" });
  await expect(reading.getByRole("listitem").first()).toBeVisible();
  await expect(changes(page)).toBeVisible({ timeout: 40_000 });
  await expect(reading).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(found(page).getByRole("heading", { name: "What we did not find" })).toBeVisible();
  await expect(cells).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("stopping keeps what was found, and says what was not looked at", async ({ page }) => {
  await openAt(page, "produce-market", "brief");
  await button(page, /Approve the Brief/).click();
  // the first of its findings is confirmed when the next one comes
  await expect(
    found(page).getByRole("button", { name: /^Similar markets.* [23] findings so far/ }),
  ).toBeVisible();
  await button(page, "Stop").click();
  await expect(found(page).getByText(/^You stopped early\./)).toBeVisible();
  await expect(
    found(page).getByRole("heading", { level: 2, name: "Similar markets and their screens" }),
  ).toBeVisible();
  await expect(found(page).getByRole("heading", { level: 2, name: "Not checked" })).toBeVisible();
  await expect(button(page, "Write my plan")).toBeVisible();
});

test("a finding says where it was read, how sure it is, and when the page is old", async ({ page }) => {
  await openAt(page, "produce-market", "research");
  const old = fact(page, "f116");
  await expect(old).toContainText("Farmers may not be charged a commission");
  await expect(old).toContainText("Official page, 2018");
  const site = old.getByRole("link", { name: /maharashtra\.gov\.in/ });
  await expect(site).toHaveAttribute("href", /^https:\/\//);
  await expect(site).toHaveAttribute("target", "_blank");
  await expect(site).toHaveAttribute("rel", /noopener/);
  // a page from this year is simply a page
  await expect(fact(page, "f143")).toContainText("One source");
  await expect(fact(page, "f143")).not.toContainText("2026");
});

test("pointing at a suggestion picks out its findings and brings them into view", async ({ page }) => {
  await openAt(page, "produce-market", "research");
  const signal = fact(page, "f036");
  await expect(signal).not.toBeInViewport();
  await changes(page)
    .getByRole("button", { name: /Let drivers keep working without a signal/ })
    .hover();
  await expect(signal).toHaveAttribute("data-picked", "true");
  await expect(signal).toBeInViewport();

  // and the other way round: the number on a finding opens its suggestion
  await signal.getByRole("button", { name: /^Behind suggestion 5:/ }).click();
  const suggestion = changes(page).getByRole("button", { name: /Let drivers keep working without a signal/ });
  await expect(suggestion).toHaveAttribute("aria-expanded", "true");
  await expect(suggestion).toBeFocused();
});

test("suggestions are added, left out, changed and taken all together", async ({ page }) => {
  await openAt(page, "produce-market", "research");
  const list = changes(page);
  await expect(list.getByText("0 of 6 decided")).toBeVisible();
  const item = (text: string) => list.getByRole("listitem").filter({ hasText: text });

  await item("who pays the commission").getByRole("button", { name: "Add" }).click();
  await expect(item("who pays the commission")).toContainText("Added");
  // the next one takes its turn
  await item("a last order time").getByRole("button", { name: "Leave out" }).click();
  await expect(item("a last order time")).toContainText("Left out");
  await expect(list.getByText("2 of 6 decided")).toBeVisible();
  await expect(page.getByText(/^4 open choices follow our suggestion\./)).toBeVisible();

  // changing one's mind
  await list.getByRole("button", { name: /a last order time/ }).click();
  await item("a last order time").getByRole("button", { name: "Add" }).click();
  await expect(item("a last order time")).toContainText("Added");

  await list.getByRole("button", { name: "Take all 4 suggestions" }).click();
  await expect(list.getByText("6 of 6 decided")).toBeVisible();
  await expect(item("photo when they deliver")).toContainText("Left out");

  // once the plan is being written they are settled
  await button(page, "Write my plan").click();
  await expect(page).toHaveURL(/\/plan/);
  await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: "Research" }).click();
  await expect(changes(page).getByText("The plan was written with these.")).toBeVisible();
  await expect(changes(page).getByRole("button", { name: "Add", exact: true })).toHaveCount(0);
});

test("the list of topics leads to a topic, with the keyboard too", async ({ page }) => {
  await openAt(page, "produce-market", "research");
  await button(page, "14 topics").press("Enter");
  const topics = page.getByRole("dialog", { name: "Topics" });
  await expect(topics.getByRole("button", { name: /Browsing a weekly list Nothing found/ })).toBeVisible();
  await topics.getByRole("button", { name: /Bills and tax/ }).press("Enter");
  await expect(found(page).getByRole("heading", { name: "Bills and tax" })).toBeInViewport();
});

test("the end says where web and Brief disagree, what was not found and how much was read", async ({
  page,
}) => {
  await openAt(page, "produce-market", "research");
  await expect(found(page).getByRole("heading", { name: "The web and your Brief disagree" })).toBeVisible();
  await expect(found(page).getByText(/^You plan to take 4% from the farmer\./)).toBeVisible();
  await expect(
    found(page).getByText(/^How buyers look through a weekly list: nothing certain/),
  ).toBeVisible();
  await expect(found(page).getByText("We read 163 pages in 5 min 18 s, after 111 searches.")).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the choices have their place in the dock, and lead to their findings and back", async ({ page }) => {
    await openAt(page, "produce-market", "research");
    const dock = button(page, "6 choices for you");
    await dock.tap();
    await expect(dock).toHaveAttribute("aria-expanded", "true");
    await changes(page).getByRole("button", { name: "2 findings behind this" }).first().tap();
    // the dock makes room for what was asked for
    await expect(dock).toHaveAttribute("aria-expanded", "false");
    await expect(fact(page, "f116")).toBeInViewport();
    await expect(fact(page, "f116")).toHaveAttribute("data-picked", "true");

    await fact(page, "f116")
      .getByRole("button", { name: /^Behind suggestion 1:/ })
      .tap();
    await expect(dock).toHaveAttribute("aria-expanded", "true");
    await changes(page).getByRole("button", { name: "Add", exact: true }).first().tap();
    await expect(button(page, "5 choices for you")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test("neither the board nor the report has serious accessibility problems at night", async ({ page }) => {
  test.setTimeout(60_000); // two full checks
  await openAt(page, "produce-market", "brief", { query: NIGHT });
  await button(page, /Approve the Brief/).click();
  await expect(found(page).getByRole("button", { name: /^Similar markets/ })).toBeVisible();
  await page.waitForTimeout(700);
  // the line that says what is being read fades in every few seconds: a fault that stays is still found
  await expect(async () => expect(await seriousA11y(page), "board").toEqual([])).toPass({ timeout: 12_000 });
  await button(page, "Skip").click();
  await expect(changes(page)).toBeVisible();
  await page.waitForTimeout(900);
  expect(await seriousA11y(page), "report").toEqual([]);
});
