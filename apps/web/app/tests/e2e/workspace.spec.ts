import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const Q = "tod=day&still=1";

async function seriousA11y(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.length})`);
}

test("a new project goes from the questions to the hand-off, with two approvals", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto(`/app/p/new?scenario=table-ordering&${Q}`);
  await expect(page).toHaveURL(/\/app\/p\/p-[a-z0-9]+/);
  await expect(page.getByText("Let guests order dinner and pay from their table")).toBeVisible();
  await expect(page.getByText(/Example interview/)).toBeVisible();

  // group 1: one explicit answer, one "You decide"
  const first = page.getByRole("region", { name: "Questions: Who uses it" });
  await first.getByRole("radio", { name: /Guests and staff/ }).click();
  await first.getByRole("button", { name: "You decide" }).nth(1).click();
  await first.getByRole("button", { name: "Why am I being asked this?" }).first().click();
  await expect(first.getByRole("note")).toContainText("staff screens");
  await first.getByRole("button", { name: "Send answers" }).click();
  await expect(page.getByText(/I added \d parts? to the Menu screen/)).toBeVisible();

  // group 2: "Decide the rest for me" goes straight to the Brief
  await page.getByRole("button", { name: "Decide the rest for me" }).click();
  await page.getByRole("button", { name: "Yes, decide the rest" }).click();
  const approveBrief = page.getByRole("button", { name: "Approve the Brief" });
  await expect(approveBrief).toBeVisible();
  await expect(page.getByRole("region", { name: "We assumed" })).toBeVisible();
  await expect(page.getByText("Version 1").first()).toBeVisible();

  // a change makes version 2 of the Brief
  await page.getByRole("button", { name: "Change something" }).click();
  // the composer takes the focus a moment later; type only once it has it (no lost keys under load)
  const composer = page.getByPlaceholder(/What should change in the Brief/);
  await expect(composer).toBeFocused();
  await composer.fill("Add allergy notes to every dish");
  await composer.press("Enter");
  await expect(page.getByText(/it is now version 2/)).toBeVisible();
  await expect(page.getByText("Notes you added")).toBeVisible();

  // Gate 1, then research plays to the end
  await approveBrief.click();
  await expect(page.getByText("Approved the Brief")).toBeVisible();
  await expect(page.getByText(/Example research: no live web search/)).toBeVisible();
  const writePlan = page.getByRole("button", { name: "Write the plan" });
  await expect(writePlan).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Leave tips out" }).click();
  await writePlan.click();

  // Gate 2, then the hand-off
  const approvePlan = page.getByRole("button", { name: "Approve the plan" });
  await expect(approvePlan).toBeVisible();
  await expect(page.getByRole("heading", { name: "Areas and screens" })).toBeVisible();
  await approvePlan.click();
  await expect(page.getByRole("heading", { name: "Plan approved and sent to the builder" })).toBeVisible();
  await expect(page.getByText("APP_SPEC.md").first()).toBeVisible();
  await expect(page.getByText(/your app is ready/i)).toHaveCount(0);
});

test("an answer in the person's own words reaches the Brief", async ({ page }) => {
  await page.goto(`/app/p/new?scenario=table-ordering&${Q}`);
  const first = page.getByRole("region", { name: "Questions: Who uses it" });
  await first.getByRole("radio", { name: /Guests at the table/ }).click();
  await first.getByRole("button", { name: "Something else" }).nth(1).click();
  await first
    .getByRole("textbox", { name: /Your own answer to: How do guests open it/ })
    .fill("Tap an NFC tag");
  await first.getByRole("button", { name: "Send answers" }).click();
  await expect(page.locator('[data-entry="answers"]')).toContainText("Tap an NFC tag");
  await page.getByRole("button", { name: "Decide the rest for me" }).click();
  await page.getByRole("button", { name: "Yes, decide the rest" }).click();
  const brief = page.getByRole("article", { name: "Brief" });
  await expect(brief.getByText("Tap an NFC tag").first()).toBeVisible();
  await expect(brief.getByText("Your answer").first()).toBeVisible();
});

test("?stage= jumps to a stage and leaves the address clean", async ({ page }) => {
  await page.goto(`/app/p/new?stage=plan&${Q}`);
  await expect(page.getByRole("button", { name: "Approve the plan" })).toBeVisible();
  await expect(page).not.toHaveURL(/stage=/);
  await expect(page.getByText("Approved the Brief")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Plan" })).toHaveAttribute("aria-selected", "true");
});

test("research can be skipped", async ({ page }) => {
  await page.goto(`/app/p/new?stage=research&${Q}`);
  await page.getByRole("button", { name: "Skip research" }).first().click();
  await expect(page.getByText(/Research skipped at/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Write the plan" })).toBeVisible();
});

test("an unknown project is a friendly not-found", async ({ page }) => {
  await page.goto(`/app/p/does-not-exist?${Q}`);
  await expect(page.getByRole("heading", { name: "We couldn't find that project" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Go to your projects" })).toHaveAttribute("href", "/app");
});

test("a phone shows one pane at a time", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/app/p/new?stage=brief&${Q}`);
  await expect(page.getByRole("button", { name: "Approve the Brief" })).toBeVisible();
  await expect(page.getByRole("tabpanel")).toBeHidden();
  await page.getByRole("button", { name: /^Preview/ }).click();
  await expect(page.getByRole("tabpanel")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve the Brief" })).toBeHidden();
});

test("the workspace has no serious accessibility problems", async ({ page }) => {
  await page.goto(`/app/p/new?stage=interview&${Q}`);
  await expect(page.getByRole("region", { name: "Questions: Who uses it" })).toBeVisible();
  expect(await seriousA11y(page)).toEqual([]);
  await page.goto(`/app/p/new?stage=plan&${Q}`);
  await expect(page.getByRole("button", { name: "Approve the plan" })).toBeVisible();
  expect(await seriousA11y(page)).toEqual([]);
});

test("every stage, in every example, has no serious accessibility problems at night", async ({ page }) => {
  test.setTimeout(90_000);
  const stages = [
    ["table-ordering", "interview"],
    ["yoga-studio", "brief"],
    ["site-safety", "research"],
    ["clinic-appointments", "plan"],
    ["table-ordering", "handoff"],
  ] as const;
  for (const [scenario, stage] of stages) {
    await page.goto(`/app/p/new?scenario=${scenario}&stage=${stage}&tod=night&still=1`);
    await expect(page.getByRole("tab", { name: "Preview" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Conversation with Mobigen" })).toBeVisible();
    expect(await seriousA11y(page), `${scenario} at ${stage}`).toEqual([]);
  }
});

test("the preview outlines the parts still to come, and the caption counts them", async ({ page }) => {
  await page.goto(`/app/p/new?scenario=yoga-studio&stage=interview&${Q}`);
  const caption = page.getByText("Fills in as you answer");
  await expect(caption).toBeVisible();
  await page
    .getByRole("region", { name: "Questions: Who uses it" })
    .getByRole("button", { name: "Send answers" })
    .click();
  await expect(page.getByText(/Classes screen, \d of \d+ parts drawn/)).toBeAttached();
  await expect(caption).toBeHidden();
});
