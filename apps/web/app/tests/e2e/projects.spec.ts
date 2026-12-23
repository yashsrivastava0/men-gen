import { expect, type Page, test } from "@playwright/test";
import type { SavedProject } from "~/session/projects";
import { DAY, NIGHT, pageProblems, savedAt, seed, seriousA11y } from "./help";
import type { Place } from "./states";

// The projects page and the homepage's line: what each project needs from the person.

const MIN = 60_000;
const MANY = 24;

/** An example project under a name of the person's own, last touched so long ago. */
function mine(
  name: string,
  slug: string,
  place: Place,
  minutesAgo: number,
  patch: Partial<SavedProject> = {},
) {
  const saved = savedAt(slug, place);
  const shift = Date.now() - minutesAgo * MIN - saved.updatedAt;
  return {
    ...saved,
    id: `p-${name.toLowerCase().replace(/\W+/g, "-")}`,
    own: true,
    title: name,
    startedAt: saved.startedAt + shift,
    updatedAt: saved.updatedAt + shift,
    commands: saved.commands.map((c) => ({ ...c, at: c.at + shift })),
    seen: { ...saved.seen, at: saved.seen.at + shift },
    ...patch,
  };
}

const four = () => [
  mine("Dental clinic", "clinic-appointments", "brief", 12),
  mine("Truck routes", "freight-fleet", "plan", 900),
  mine("Village market", "produce-market", "questions", 90),
  mine("Site checks", "site-safety", "end", 9000),
];

async function open(page: Page, list: SavedProject[], query = DAY) {
  await seed(page, ...list);
  await page.goto(`/app?${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const card = (page: Page, name: string) => page.getByRole("article", { name });

/** The list of a first visit: signed in by email, nothing saved before. */
async function firstVisit(page: Page) {
  await page.goto(`/sign-in?${DAY}`);
  await page.getByLabel("Email").fill("asha.rao@example.com");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
}

test("a first visit begins with an idea, and examples of every size beneath", async ({ page }) => {
  await firstVisit(page);
  await expect(heading(page)).toHaveText("What should your app do?");
  const shelf = page.getByRole("region", { name: "Examples to look through" });
  await expect(shelf.getByRole("article")).toHaveCount(4);
  const sizes = await shelf.getByText(/^(Small|Medium|Large), \d+ screens/).allInnerTexts();
  expect(new Set(sizes.map((s) => s.split(",")[0])).size).toBe(3);
  const lines = new Set(
    await shelf
      .getByRole("link")
      .evaluateAll((all) => all.map((a) => a.getAttribute("href")?.split("/").pop())),
  );
  expect(lines.size).toBe(4);
  await card(page, "Garden Kitchen").getByRole("link").click();
  await expect(page).toHaveURL(/\/app\/p\/\w+\/build(\?|$)/);
});

test("the examples can be hidden, brought back at once, and shown again from the settings", async ({
  page,
}) => {
  await firstVisit(page);
  await page.getByRole("button", { name: "Hide examples" }).click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show them again" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("article")).toHaveCount(4);
  await page.getByRole("button", { name: "Hide examples" }).click();
  await page.reload();
  await expect(heading(page)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.goto(`/app/settings?${DAY}`);
  await page.getByRole("button", { name: "Show them again" }).click();
  await expect(page.getByText("They are on your projects page again.")).toBeVisible();
  await page.getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("article")).toHaveCount(4);
});

test("an idea typed on the page becomes a project", async ({ page }) => {
  await firstVisit(page);
  await page.getByLabel("Describe your new app").fill("Let parents see the school bus on a map");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/p\/\w+\/questions(\?|$)/);
  await expect(page.getByText("Let parents see the school bus on a map").first()).toBeVisible();
});

test("what waits comes first, the others by whose turn it is", async ({ page }) => {
  await open(page, four());
  await expect(page).toHaveTitle("● 3 projects are waiting for you · Mobigen");
  await expect(heading(page)).toHaveText("Your Brief is waiting for you");
  const waiting = page.getByRole("region", { name: "Also waiting for you" });
  await expect(waiting.getByRole("article")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "Done" }).getByRole("article")).toHaveCount(1);
  // the size of a large plan says what is in its first version and what waits
  await expect(card(page, "Truck routes")).toContainText(/Large, \d+ screens first, \d+ later/);
  await expect(page.getByLabel("Find a project")).toHaveCount(0);
  await card(page, "Dental clinic").getByRole("link", { name: "Read your Brief" }).click();
  await expect(page).toHaveURL(/\/app\/p\/p-dental-clinic\/brief/);
});

test("with only finished projects the page says that nothing waits", async ({ page }) => {
  await open(page, [mine("Site checks", "site-safety", "end", 9000)]);
  await expect(heading(page)).toHaveText("Nothing is waiting for you");
  await page.getByRole("button", { name: "New app" }).click();
  await expect(page.getByLabel("Describe your new app")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Describe your new app")).toHaveCount(0);
});

test("New app opens on the page, keeps the focus where one puts it, and gives it back", async ({ page }) => {
  await open(page, four());
  const button = page.getByRole("button", { name: "New app" });
  await button.click();
  const field = page.getByLabel("Describe your new app");
  await expect(field).toBeFocused();
  // the list draws itself anew every five seconds; that is no reason to move the focus
  await page.getByRole("button", { name: "Close" }).focus();
  await page.waitForTimeout(5500);
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  await field.press("Escape");
  await expect(field).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("a project is renamed in its place, by menu and by F2", async ({ page }) => {
  await open(page, four());
  await page.getByRole("button", { name: "More for Truck routes" }).click();
  await page.getByRole("menuitem", { name: /^Rename/ }).click();
  const field = page.getByLabel("New name for Truck routes");
  await expect(field).toBeFocused();
  // the menu has closed by now, and must not have taken the focus with it
  await page.waitForTimeout(500);
  await expect(field).toBeFocused();
  await page.keyboard.type("Harbour deliveries");
  await page.keyboard.press("Enter");
  const link = page.getByRole("link", { name: "Harbour deliveries" });
  await expect(link).toBeFocused();
  await page.keyboard.press("F2");
  await page.getByLabel("New name for Harbour deliveries").fill("Something else");
  await page.keyboard.press("Escape");
  await expect(link).toBeFocused();
  await page.reload();
  await expect(card(page, "Harbour deliveries")).toBeVisible();
  // inside the project it is called the same, in the bar and in the tab
  await page.getByRole("link", { name: "Harbour deliveries" }).click();
  await expect(page.locator("[data-studio]")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("heading", { level: 1 })).toHaveText("Harbour deliveries");
  await expect(page).toHaveTitle(/Harbour deliveries · Plan · Mobigen$/);
});

test("a deleted project leaves its place with a way back", async ({ page }) => {
  await open(page, four());
  await page.getByRole("link", { name: "Village market" }).focus();
  await page.keyboard.press("Delete");
  await expect(card(page, "Village market")).toHaveCount(0);
  await expect(page.getByText("Village market is deleted.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Bring it back" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Village market" })).toBeFocused();
  // the first one by menu: the next one that waits takes its place
  await page.getByRole("button", { name: "More for Dental clinic" }).click();
  await page.getByRole("menuitem", { name: /^Delete/ }).click();
  await expect(page.getByText("Dental clinic is deleted.")).toBeVisible();
  await expect(heading(page)).not.toHaveText("Your Brief is waiting for you");
  const saved = await page.evaluate(() =>
    Object.keys(JSON.parse(localStorage.getItem("mobigen-studio") ?? "").state.projects),
  );
  expect(saved).toHaveLength(3);
  expect(saved).not.toContain("p-dental-clinic");
});

test("with many projects there is a search and a filter", async ({ page }) => {
  const places: Place[] = ["brief", "plan", "end", "questions"];
  const list = Array.from({ length: MANY }, (_, i) =>
    mine(`Shop ${i + 1}`, "table-ordering", places[i % 4] as Place, i * 60 + 5),
  );
  await open(page, [...list, mine("São Tomé ferry", "clinic-appointments", "end", 99_999)]);
  expect(await seriousA11y(page)).toEqual([]);
  await page.keyboard.press("/");
  const find = page.getByLabel("Find a project");
  await expect(find).toBeFocused();
  await find.fill("sao fer");
  await expect(page.getByRole("region", { name: "All projects" }).getByRole("article")).toHaveCount(1);
  await expect(card(page, "São Tomé ferry")).toBeVisible();
  await find.fill("zeppelin");
  await expect(page.getByText("No project has “zeppelin” in it")).toBeVisible();
  await page.getByRole("button", { name: "Show all projects" }).click();
  await page.getByRole("button", { name: /^Done/ }).click();
  await expect(page.getByRole("region", { name: "Done" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Also waiting for you" })).toHaveCount(0);
});

for (const [light, query] of [
  ["day", DAY],
  ["night", NIGHT],
] as const)
  test(`the list has no serious accessibility problems by ${light}, and no sideways scroll`, async ({
    page,
  }) => {
    const problems = pageProblems(page);
    await open(page, four(), query);
    await expect(page.getByRole("article")).toHaveCount(4);
    expect(await seriousA11y(page)).toEqual([]);
    for (const width of [320, 390, 820, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(over, `${width} px wide`).toBeLessThanOrEqual(0);
    }
    expect(await seriousA11y(page)).toEqual([]);
    expect(problems).toEqual([]);
  });

for (const by of ["pointer", "keyboard"] as const)
  test(`the page of a project is fetched once one is reached by ${by}, not before`, async ({ page }) => {
    const fetched: string[] = [];
    page.on("request", (r) => {
      if (/\/Studio[-.]/.test(r.url())) fetched.push(r.url());
    });
    await open(page, four());
    await page.waitForLoadState("networkidle");
    expect(fetched).toEqual([]);
    const last = page.getByRole("article").last();
    if (by === "pointer") await last.hover();
    else await last.getByRole("link").focus();
    await expect.poll(() => fetched.length).toBeGreaterThan(0);
  });

test("on a phone what waits is said in one line, and read aloud whole", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, four());
  const said = page.getByRole("article").getByText(/^Your plan is waiting/);
  await expect(said).toHaveText("Your plan is waiting for you");
  const lines = await said.evaluate(
    (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
  );
  expect(lines).toBeLessThan(1.5);
});

test("the homepage offers the project that waits, and nothing to anybody else", async ({ page, browser }) => {
  await seed(page, ...four());
  await page.goto(`/?${DAY}`);
  const line = page.getByRole("link", { name: /^Continue: Dental clinic/ });
  await expect(line).toHaveText("Continue: Dental clinic. Your Brief is waiting for you.");
  await line.click();
  await expect(page).toHaveURL(/\/app\/p\/p-dental-clinic\/brief/);

  // signed out: the line is word for word and element for element what it always was
  const other = await (await browser.newContext()).newPage();
  await other.goto(`/?${DAY}`);
  await expect(other.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
  expect(await other.locator(".hero-eyebrow").evaluate((el) => el.outerHTML)).toBe(
    '<p class="hero-eyebrow">AI mobile app builder</p>',
  );
  await other.context().close();
});

test("the homepage does not count an example nobody has touched", async ({ page }) => {
  await seed(page, mine("Dental clinic", "clinic-appointments", "brief", 12, { seeded: true, own: false }));
  await page.goto(`/?${DAY}`);
  await expect(page.getByRole("link", { name: "My projects" }).first()).toBeVisible();
  await expect(page.locator(".hero-eyebrow")).toHaveText("AI mobile app builder");
});
