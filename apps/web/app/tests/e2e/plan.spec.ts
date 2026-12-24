import { expect, type Page, test } from "@playwright/test";
import { standIn } from "../stand-in";
import { IDEA } from "../stand-in/compass";
import { DAY, NIGHT, openAt, pageProblems, seriousA11y, startWith } from "./help";

// The plan: every screen of the app before any of it is built. Found, read, walked through, approved.

const map = (page: Page) => page.getByRole("region", { name: /^Map of all screens/ });
const tile = (page: Page, name: string) => map(page).getByRole("link", { name, exact: true });
const view = (page: Page, name: string) =>
  page.getByRole("group", { name: "View" }).getByRole("button", { name, exact: true });
const opened = (page: Page, name: string) => page.getByRole("region", { name: `The screen ${name}` });
const title = (page: Page) => page.getByRole("main").getByRole("heading", { level: 1 });
/** In the journey that is open; the folded ones have the same button, switched off (`inert`). */
const walk = (page: Page) =>
  page.locator("div:not([inert]) > div > button").filter({ hasText: "Walk through it" });
/** Where the camera is: the map's one layer that moves. */
const camera = (page: Page) => map(page).locator("[data-world]").getAttribute("style");

test.describe("the map", () => {
  test("shows every screen, all in sight, without moving anything", async ({ page }) => {
    const problems = pageProblems(page);
    await openAt(page, "yoga-studio", "plan");
    await expect(title(page)).toHaveText("18 screens");
    await expect(map(page).getByRole("link")).toHaveCount(18);
    const window = await map(page).boundingBox();
    if (!window) throw new Error("nothing to measure");
    for (const screen of await map(page).getByRole("link").all()) {
      const box = await screen.boundingBox();
      if (!box) throw new Error("a screen has no place");
      expect(box.x).toBeGreaterThanOrEqual(window.x);
      expect(box.y).toBeGreaterThanOrEqual(window.y);
      expect(box.x + box.width).toBeLessThanOrEqual(window.x + window.width);
      expect(box.y + box.height).toBeLessThanOrEqual(window.y + window.height);
    }
    // a small app has nothing to filter or to tick off
    await expect(page.getByRole("button", { name: "Whose screens" })).toHaveCount(0);
    expect(problems).toEqual([]);
  });

  test("a screen opens with all the plan says about it, has an address, and closes again", async ({
    page,
  }) => {
    await openAt(page, "yoga-studio", "plan");
    await tile(page, "Class details").click();
    const about = opened(page, "Class details");
    await expect(about.getByRole("heading", { level: 2, name: "Class details" })).toBeFocused();
    await expect(about.getByText("Everything about one class, and the way to book it")).toBeVisible();
    await expect(about.getByRole("heading", { name: "What is on it" })).toBeVisible();
    await expect(page).toHaveURL(/[?&]screen=/);

    // the arrow keys turn to the next one, and that is not a step for Back
    await page.keyboard.press("ArrowRight");
    await expect(opened(page, "My bookings")).toBeVisible();
    await page.reload();
    await expect(opened(page, "My bookings")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(opened(page, "My bookings")).toHaveCount(0);
    await expect(tile(page, "My bookings")).toBeFocused();
    await expect(page).not.toHaveURL(/[?&]screen=/);
    await expect(page).toHaveURL(/\/plan(\?|$)/);
  });

  test("Back closes a screen, and asking about it starts in the text box", async ({ page }) => {
    await openAt(page, "yoga-studio", "plan");
    await tile(page, "Class packs").click();
    await expect(opened(page, "Class packs")).toBeVisible();
    await page.goBack();
    await expect(opened(page, "Class packs")).toHaveCount(0);
    await page.goForward();
    await opened(page, "Class packs").getByRole("button", { name: "Ask about this screen" }).click();
    await expect(page.getByRole("region", { name: "Conversation" }).getByRole("textbox")).toBeFocused();
  });

  test("works with the keyboard alone", async ({ page }) => {
    await openAt(page, "yoga-studio", "plan");
    const first = tile(page, "Weekly timetable");
    await first.focus();
    await page.keyboard.press("ArrowRight");
    await expect(tile(page, "Class details")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(opened(page, "Class details").getByRole("heading", { level: 2 })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(opened(page, "Class details")).toHaveCount(0);
    // the focus is where the person was, or at the screen they turned to, and the arrows go on from there
    await expect(tile(page, "Class details")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(opened(page, "Class details")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(opened(page, "My bookings")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tile(page, "My bookings")).toBeFocused();
    await expect.poll(() => camera(page)).toContain("scale(1)");
    await page.keyboard.press("ArrowLeft");
    await expect(tile(page, "Class details")).toBeFocused();

    // plus comes nearer, 0 shows all of it again
    await map(page).focus();
    await page.keyboard.press("0");
    await expect.poll(() => camera(page)).toContain("scale(1)");
    const whole = await camera(page);
    await page.keyboard.press("+");
    await expect.poll(() => camera(page)).not.toBe(whole);
    await page.keyboard.press("0");
    await expect.poll(() => camera(page)).toContain("scale(1)");
  });

  test("the hand moves it, and the end of a drag opens nothing", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.getByRole("button", { name: "Zoom in" }).click();
    await page.waitForTimeout(900); // the camera has arrived
    const before = await camera(page);
    const box = await map(page).boundingBox();
    if (!box) throw new Error("nothing to drag");
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 160, y - 60, { steps: 8 });
    await page.mouse.up();
    await expect.poll(() => camera(page)).not.toBe(before);
    await expect(page).not.toHaveURL(/[?&]screen=/);
  });

  test("web portals open in a browser window", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    const portal = map(page).locator('[data-kind="web"]').first();
    const name = (await portal.locator(".sr-only").textContent()) ?? "";
    await portal.focus();
    await page.keyboard.press("Enter");
    await expect(opened(page, name).getByRole("heading", { level: 2 })).toHaveText(name);
    await expect(page.locator("[data-phone]:visible")).toHaveCount(0);
  });
});

test("the plan is written in front of you: first the places, then the drawings", async ({ page }) => {
  test.setTimeout(60_000);
  const problems = pageProblems(page);
  await openAt(page, "produce-market", "research");
  await page.getByRole("button", { name: "Write my plan" }).click();
  await expect(page.getByRole("heading", { name: "Your plan is being written" })).toBeVisible();
  const empty = map(page).locator('[data-state="frame"]');
  await expect(map(page).getByRole("link")).toHaveCount(37);
  await expect(empty.first()).toBeVisible();
  // a screen keeps its place while the others are written
  const place = () => map(page).getByRole("link").last().getAttribute("style");
  const before = await place();
  await expect(empty).toHaveCount(0, { timeout: 30_000 });
  expect(await place()).toBe(before);
  await expect(page.getByRole("button", { name: /^Approve the plan/ })).toBeEnabled({ timeout: 20_000 });
  expect(problems).toEqual([]);
});

test.describe("finding something in a large plan", () => {
  test("Ctrl K finds a screen by a few letters and goes there", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    await expect(map(page).getByRole("link").first()).toBeVisible();
    await page.keyboard.press("Control+k");
    const finder = page.getByRole("dialog", { name: "Find something in the plan" });
    await expect(finder.getByRole("combobox")).toBeFocused();
    await page.keyboard.type("accept a tr");
    await expect(finder.getByRole("option").first()).toContainText("Accept a trip");
    await page.keyboard.press("Enter");
    await expect(finder).toBeHidden();
    await expect(opened(page, "Accept a trip")).toBeVisible();
    await page.waitForTimeout(400); // the finder is gone, and has not taken the focus with it
    await expect(opened(page, "Accept a trip").getByRole("heading", { level: 2 })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tile(page, "Accept a trip")).toBeFocused();
  });

  test("the field is ready with the click, before the first letter can come", async ({ page }) => {
    await openAt(page, "yoga-studio", "plan");
    const button = page.getByRole("button", { name: "Find a screen, an area or a journey" });
    const ready = await button.evaluate(async (el: HTMLElement) => {
      el.focus();
      el.click();
      // no frame and no other event has passed yet
      for (let i = 0; i < 6; i++) await Promise.resolve();
      return document.activeElement?.getAttribute("role");
    });
    expect(ready).toBe("combobox");
    // and whoever only looked is back at the button
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  });

  test("says so when there is nothing with that name", async ({ page }) => {
    await openAt(page, "yoga-studio", "plan");
    await page.getByRole("button", { name: "Find a screen, an area or a journey" }).click();
    await page.keyboard.type("spaceship");
    await expect(page.getByRole("dialog").getByText("Nothing in the plan is called that.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("one kind of user at a time", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    await page.getByRole("button", { name: "Whose screens" }).click();
    await page.getByRole("menuitemradio", { name: /^Driver/ }).click();
    const lit = map(page).locator('[data-lit="true"]');
    await expect(lit.first()).toBeAttached();
    const some = await lit.count();
    expect(some).toBeLessThan(141);
    // the list keeps to the same choice
    await view(page, "List").click();
    await expect(page.getByRole("table").getByRole("link")).toHaveCount(some);
    await page.getByRole("button", { name: "Show all screens again" }).click();
    await expect(page.getByRole("table").getByRole("link")).toHaveCount(141);
  });

  test("areas are ticked off, and stay ticked after a refresh", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    await page.getByRole("button", { name: "0 of 10 areas looked at" }).click();
    await page.getByRole("checkbox", { name: "Looked at: Trips" }).click();
    const one = page.getByRole("button", { name: "1 of 10 areas looked at" });
    await expect(one).toBeVisible();
    await page.reload();
    await expect(one).toBeVisible();
  });
});

test("a journey lies on the map with its numbers and is walked step by step", async ({ page }) => {
  await openAt(page, "yoga-studio", "plan");
  await view(page, "Journeys").click();
  await expect(title(page)).toHaveText("4 journeys");
  await expect(page).toHaveURL(/view=journeys/);
  // the screens on its way stay lit, the rest steps back
  await expect(map(page).locator('[data-lit="true"]').first()).toBeAttached();
  await expect(map(page).locator('[data-lit="false"]').first()).toBeAttached();

  await walk(page).click();
  await expect(page.getByRole("region", { name: "Book a class, step 1 of 4" })).toBeVisible();
  await page.getByRole("button", { name: "Next step", exact: true }).last().click();
  const second = page.getByRole("region", { name: "Book a class, step 2 of 4" });
  await expect(second.getByRole("heading", { level: 2 })).toContainText("Check time, instructor and places");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("region", { name: "Book a class, step 1 of 4" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("region", { name: /Book a class, step/ })).toHaveCount(0);
  await expect(page).toHaveURL(/view=journeys/);
});

test("the other views: a list, the data, who can do what, and the files", async ({ page }) => {
  const problems = pageProblems(page);
  await openAt(page, "freight-fleet", "plan");
  await view(page, "List").click();
  const rows = page.getByRole("table").getByRole("link");
  await expect(rows).toHaveCount(141);
  // a row opens its screen; ten screens on, the list has kept up and the focus is in that row
  await rows.first().click();
  await expect(page.getByText("1 of 141", { exact: true })).toBeVisible();
  for (let at = 2; at <= 11; at++) {
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText(`${at} of 141`, { exact: true })).toBeVisible();
  }
  await page.keyboard.press("Escape");
  await expect(rows.nth(10)).toBeFocused();
  await expect(rows.nth(10)).toBeInViewport();
  await view(page, "Data").click();
  await expect(title(page)).toHaveText(/kinds of data$/);
  await view(page, "Who can do what").click();
  await expect(page.getByRole("table").getByRole("columnheader")).toHaveCount(12);
  // it can be read without colours
  await expect(page.getByRole("table").getByText("Some", { exact: true }).first()).toBeVisible();
  await view(page, "Files").click();
  await expect(title(page)).toHaveText("60 files");
  await page.getByRole("button", { name: "INDEX.md" }).click();
  await expect(page).toHaveURL(/file=INDEX.md/);
  await expect(page.getByRole("heading", { level: 2, name: "INDEX.md" })).toBeVisible();
  // Back goes through the views the way the person came
  await page.goBack();
  await page.goBack();
  await expect(title(page)).toHaveText("Who can do what");
  expect(problems).toEqual([]);
});

// no example asks this question: agents that play a saved practice run do (tests/stand-in)
test("what is first and what waits: moved by hand and with the keyboard", async ({
  browser,
  contextOptions,
  baseURL,
}) => {
  test.setTimeout(90_000);
  const agents = await standIn(baseURL ?? "");
  agents.research.goAway();
  const context = await browser.newContext({ ...contextOptions, baseURL: agents.url });
  try {
    const page = await context.newPage();
    const press = (name: string | RegExp) => page.getByRole("button", { name }).click();
    await startWith(page, IDEA);
    // our agents count the size themselves: nobody is asked for it (D-282)
    await press("Decide the rest for me");
    await press("Yes, decide the rest");
    await press("Approve the Brief");
    // what was assumed makes a new version, which wants its own yes
    await expect(page.getByText(/Please look at version/)).toBeVisible();
    await press("Approve the Brief");
    await expect(title(page)).toHaveText("First version, or later?");

    const first = page.getByRole("region", { name: "First version", exact: true });
    const later = page.getByRole("region", { name: "Later", exact: true });
    const card = first.getByRole("listitem").first();
    const name = (await card.getByRole("button").getAttribute("aria-label"))?.replace("Move to later: ", "");
    const toLater = page.getByRole("button", { name: `Move to later: ${name}`, exact: true });
    const toFirst = page.getByRole("button", { name: `Move to the first version: ${name}`, exact: true });

    const [from, to] = [await card.boundingBox(), await later.boundingBox()];
    if (!from || !to) throw new Error("nothing to move");
    await page.mouse.move(from.x + 40, from.y + 14);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 60, { steps: 12 });
    await page.mouse.up();
    await expect(later.getByRole("listitem").filter({ has: toFirst })).toBeVisible();

    // back with the keyboard: the focus goes along, and a screen reader hears where it went
    await toFirst.focus();
    await page.keyboard.press("Enter");
    await expect(first.getByRole("listitem").filter({ has: toLater })).toBeVisible();
    await expect(toLater).toBeFocused();
    await expect(page.getByText(`${name} is in the first version.`)).toBeAttached();
  } finally {
    await context.close();
    await agents.stop();
  }
});

test("says why there are more screens than in the Brief, and leads to each of them", async ({ page }) => {
  await openAt(page, "freight-fleet", "plan");
  const group = page.getByRole("button", { name: /^Different from your Brief/ });
  await expect(group).toContainText("141 screens instead of 132");
  await group.click();
  await expect(page.getByText("Your Brief had 132: 9 are new.")).toBeVisible();
  await page.getByRole("button", { name: "Show which" }).click();
  await page.getByRole("button", { name: /^Add a driver/ }).click();
  await expect(opened(page, "Add a driver")).toBeVisible();
});

test("open decisions are named, and the approval needs a yes to them", async ({ page }) => {
  await openAt(page, "freight-fleet", "plan");
  const found = page.getByRole("region", { name: "What the check of the plan found" });
  await expect(found.getByText("2 things need your decision")).toBeVisible();
  const approve = page.getByRole("button", { name: /^Approve the plan/ });
  await expect(approve).toBeDisabled();
  await page.getByRole("checkbox", { name: /Approve it anyway/ }).click();
  await approve.click();
  await expect(page).toHaveURL(/\/build(\?|$)/);

  // the approved plan can still be read, but not approved a second time
  await page.getByRole("navigation", { name: "Steps" }).getByRole("link", { name: "Plan" }).click();
  await expect(title(page)).toHaveText("141 screens");
  await expect(page.getByRole("button", { name: /^Approve the plan/ })).toHaveCount(0);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("areas are rows, and a screen opens at its full size", async ({ page }) => {
    const problems = pageProblems(page);
    await openAt(page, "freight-fleet", "plan");
    await expect(title(page)).toHaveText("141 screens");
    await expect(map(page)).toHaveCount(0);
    const trips = page.getByRole("region", { name: "Trips", exact: true });
    await trips.getByRole("button", { name: "Accept a trip" }).tap();
    const page1 = page.getByRole("dialog", { name: "Accept a trip" });
    await expect(page1).toContainText("Driver app, Trips");
    await page1.getByRole("button", { name: "The next screen" }).tap();
    await expect(page.getByRole("dialog", { name: "Trip accepted" })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(problems).toEqual([]);
  });

  test("a journey is walked, and the finder leads to an area", async ({ page }) => {
    await openAt(page, "freight-fleet", "plan");
    await view(page, "Journeys").tap();
    await walk(page).tap();
    await expect(page.getByRole("dialog")).toContainText("Step 1 of");
    await page.getByRole("dialog").getByRole("button", { name: "Next step" }).tap();
    await expect(page.getByRole("dialog")).toContainText("Step 2 of");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: "Find a screen, an area or a journey" }).tap();
    await page.keyboard.type("invoices");
    await page
      .getByRole("option", { name: /^\d*\s*Invoices/ })
      .last()
      .tap();
    await expect(page.getByRole("region", { name: "Invoices", exact: true })).toBeInViewport();

    // a screen the finder led to goes back to its place in the rows
    await page.getByRole("button", { name: "Find a screen, an area or a journey" }).tap();
    await page.keyboard.type("accept a tr");
    await page.getByRole("option").first().tap();
    await expect(page.getByRole("dialog", { name: "Accept a trip" })).toBeVisible();
    await page.waitForTimeout(400); // the finder is gone
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Accept a trip" })).toBeFocused();
  });
});

test("without motion everything is there at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openAt(page, "yoga-studio", "plan");
  await tile(page, "Class details").click();
  await expect(opened(page, "Class details").getByText("What is on it")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opened(page, "Class details")).toHaveCount(0);
});

for (const [light, query] of [
  ["day", DAY],
  ["night", NIGHT],
] as const) {
  test(`no view of the plan has serious accessibility problems by ${light}`, async ({ page }) => {
    test.setTimeout(120_000);
    await openAt(page, "freight-fleet", "plan", { query });
    for (const name of ["Map", "List", "Journeys", "Data", "Who can do what", "Files"]) {
      await view(page, name).click();
      await page.waitForTimeout(900); // it has arrived: half-faded text has no contrast yet
      expect(await seriousA11y(page), name).toEqual([]);
    }
    await view(page, "Map").click();
    await tile(page, "Accept a trip").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1500);
    expect(await seriousA11y(page), "a screen").toEqual([]);
  });
}
