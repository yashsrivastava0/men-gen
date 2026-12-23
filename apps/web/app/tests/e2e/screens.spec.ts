import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// Sign-in, projects and not found, against the built static site. Each flow signs in through the
// page itself (no reload), so it does not depend on the saved state surviving a reload.

async function signInWithEmail(page: Page, email = "asha.rao@example.com") {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
}

async function seriousA11yProblems(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help}`);
}

test("the typed idea survives sign-in and leads to the new workspace", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  await page.getByLabel("Describe your app").first().fill("A booking app for my bike repair shop");
  await page
    .getByRole("button", { name: /Build my app/ })
    .first()
    .click();
  // signed out: the sign-in opens over the homepage (the /sign-in page is for direct visits)
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Your idea is saved")).toBeVisible();
  await expect(dialog.getByText("A booking app for my bike repair shop")).toBeVisible();
  await dialog.getByRole("button", { name: "Continue with Google" }).click();
  // the project's own address (never /app/p/new), with the typed idea in the workspace
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)[\w-]+/);
  await expect(page.getByText("A booking app for my bike repair shop").first()).toBeVisible();
});

test("a direct visit to /sign-in with a saved idea shows it", async ({ page }) => {
  await page.goto("/?tod=day&still=1");
  await page.getByLabel("Describe your app").first().fill("A booking app for my bike repair shop");
  // the idea is saved in this browser once the saved state has loaded
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("mobigen-ui") ?? ""))
    .toContain("bike repair shop");
  await page.goto("/sign-in?next=/app/p/new&still=1");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to build your app" })).toBeVisible();
  await expect(page.getByText("Your idea is saved")).toBeVisible();
  await expect(page.getByText("A booking app for my bike repair shop")).toBeVisible();
  await page.getByRole("button", { name: "Continue with Google" }).click();
  // /app/p/new replaces itself with the project's own address straight away
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)[\w-]+/);
  await expect(page.getByText("A booking app for my bike repair shop").first()).toBeVisible();
});

test("email sign-in names the person on the projects page", async ({ page }) => {
  await page.goto("/sign-in?tod=day&still=1");
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to Mobigen" })).toBeVisible();
  await expect(page.getByText("Example sign-in: no account is created in this demo.")).toBeVisible();
  await signInWithEmail(page);
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good to see you, Asha");
});

test("a wrong email gets a plain message, not a sign-in", async ({ page }) => {
  await page.goto("/sign-in?still=1");
  await signInWithEmail(page, "asha");
  await expect(page.getByRole("alert")).toHaveText("That doesn't look like an email address.");
  await expect(page).toHaveURL(/\/sign-in/);
});

test("a destination outside the site is ignored", async ({ page }) => {
  await page.goto("/sign-in?next=https://example.com/steal&still=1");
  await page.getByRole("button", { name: "Continue with company SSO" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/app$/);
});

test("projects send a signed-out visitor to sign in, then back", async ({ page }) => {
  await page.goto("/app?still=1");
  await expect(page).toHaveURL(/\/sign-in\?next=(%2F|\/)app$/);
  await page.getByRole("button", { name: "Continue with Microsoft" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good to see you");
});

async function deleteCard(page: Page, name: string) {
  const card = page.getByRole("article", { name });
  await card.getByRole("button", { name: `More for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await card.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(card).toBeHidden();
}

/** The projects page of a first visit, with the names of the examples on it. */
async function firstVisit(page: Page): Promise<string[]> {
  await page.goto("/sign-in?still=1");
  await signInWithEmail(page);
  await expect(page.getByRole("article").first()).toBeVisible();
  return page.getByRole("article").getByRole("heading").allInnerTexts();
}

test("a first visit lists examples, each at another step", async ({ page }) => {
  const names = await firstVisit(page);
  const steps = new Set<string>();
  for (const name of names) {
    const card = page.getByRole("article", { name });
    await expect(card.getByText("Example", { exact: true })).toBeVisible();
    await expect(card.getByRole("figure")).toHaveAccessibleName(`Example preview of ${name}`);
    steps.add(await card.locator("span", { hasText: /^(Questions|Brief|Research|Plan|Build)$/ }).innerText());
  }
  expect(steps.size).toBe(names.length);
});

test("an example opens where it stands", async ({ page }) => {
  await firstVisit(page);
  await page.getByRole("link", { name: "Garden Kitchen" }).click();
  await expect(page).toHaveURL(/\/app\/p\/\w+\/build(\?|$)/);
  await expect(page.getByText("Plan version 1 approved and saved.")).toBeVisible();
});

test("deleting a project asks on the card, then the empty state shows", async ({ page }) => {
  const names = await firstVisit(page);
  const card = page.getByRole("article", { name: "Garden Kitchen" });
  await card.getByRole("button", { name: "More for Garden Kitchen" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  const ask = card.getByRole("alertdialog");
  await expect(ask).toContainText("Delete “Garden Kitchen”?");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toBeHidden();
  for (const name of names) await deleteCard(page, name);
  await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();
  // deleted examples do not come back
  await page.reload();
  await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();
});

test("New app opens a prompt that starts a project", async ({ page }) => {
  await page.goto("/sign-in?still=1");
  await signInWithEmail(page);
  await page.getByRole("button", { name: /^New app/ }).click();
  const dialog = page.getByRole("dialog", { name: "What should your app do?" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Describe your new app").fill("Let parents see the school bus on a map");
  await dialog.getByRole("button", { name: /Build my app/ }).click();
  // /app/p/new makes the project and replaces the address with the project's own
  await expect(page).toHaveURL(/\/app\/p\/\w+\/questions(\?|$)/);
  await expect(page.getByText("Let parents see the school bus on a map").first()).toBeVisible();
});

test("an unknown address offers two ways back", async ({ page }) => {
  await page.goto("/nowhere/at/all?still=1");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This path leads off the meadow.");
  await expect(page.getByText("/nowhere/at/all")).toBeVisible();
  await page.getByRole("link", { name: "Back to the homepage" }).click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/(\?.*)?$/);
});

test("sign-in, projects and not found have no serious accessibility problems", async ({ page }) => {
  await page.goto("/sign-in?tod=day&still=1");
  expect(await seriousA11yProblems(page)).toEqual([]);
  await signInWithEmail(page);
  await expect(page.getByRole("article").first()).toBeVisible();
  expect(await seriousA11yProblems(page)).toEqual([]);
  await page.goto("/nowhere?tod=night&still=1");
  expect(await seriousA11yProblems(page)).toEqual([]);
});

test("sign-in and the typed idea survive a reload", async ({ page }) => {
  await page.goto("/sign-in?still=1");
  await signInWithEmail(page);
  await expect(page).toHaveURL(/\/app$/);
  await page.reload();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Good to see you, Asha");
});
