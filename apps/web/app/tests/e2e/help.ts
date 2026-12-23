import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page } from "@playwright/test";
import type { SavedProject } from "~/session/projects";
import { PROJECTS_FILE } from "./setup";
import type { Place } from "./states";

/** Quiet pages: by day, with the meadow as a still picture. */
export const DAY = "tod=day&still=1";
export const NIGHT = "tod=night&still=1";

let projects: Record<string, SavedProject> | null = null;
/** An example project as if someone had agreed with everything until that step. */
export function savedAt(slug: string, place: Place): SavedProject {
  projects ??= JSON.parse(readFileSync(PROJECTS_FILE, "utf8")) as Record<string, SavedProject>;
  const project = projects[`${slug}/${place}`];
  if (!project) throw new Error(`No example "${slug}" at "${place}"`);
  return project;
}

/** Signs the visitor in and puts these projects in the browser. What is already there is left alone. */
export async function seed(page: Page, ...list: SavedProject[]) {
  await page.addInitScript(
    ({ ui, projects }) => {
      if (!localStorage.getItem("mobigen-ui")) localStorage.setItem("mobigen-ui", ui);
      const saved = JSON.parse(localStorage.getItem("mobigen-studio") ?? "null");
      const state = { projects: { ...projects, ...saved?.state.projects }, seeded: true };
      localStorage.setItem("mobigen-studio", JSON.stringify({ state, version: 1 }));
    },
    {
      ui: JSON.stringify({ state: { signedIn: true, userName: "Asha Rao", light: "day" }, version: 0 }),
      projects: Object.fromEntries(list.map((p) => [p.id, p])),
    },
  );
}

/**
 * Opens an example project at a step. `minutesAgo`: it has been left alone for that long. `lastSeen`: the
 * person closed the page right after they had said yes to that step, and the project went on without them.
 */
export async function openAt(
  page: Page,
  slug: string,
  place: Place,
  {
    query = DAY,
    step = "",
    minutesAgo = 0,
    lastSeen,
  }: { query?: string; step?: string; minutesAgo?: number; lastSeen?: Place } = {},
): Promise<SavedProject> {
  const saved = savedAt(slug, place);
  const shift = Date.now() - minutesAgo * 60_000 - saved.updatedAt;
  const project: SavedProject = {
    ...saved,
    id: `p-${slug}-${place}`,
    startedAt: saved.startedAt + shift,
    updatedAt: saved.updatedAt + shift,
    commands: saved.commands.map((c) => ({ ...c, at: c.at + shift })),
    seen: lastSeen
      ? { seq: savedAt(slug, lastSeen).seen.seq, at: (saved.commands.at(-1)?.at ?? saved.updatedAt) + shift }
      : { ...saved.seen, at: saved.seen.at + shift },
  };
  await seed(page, project);
  await page.goto(`/app/p/${project.id}/${step}?${query}`);
  await expect(page.locator("[data-studio]")).toBeVisible();
  return project;
}

/** Types an idea on the homepage as a signed-in visitor and starts the project. */
export async function startWith(page: Page, idea: string, query = DAY) {
  await seed(page);
  await page.goto(`/?${query}`);
  await page.getByLabel("Describe your app").first().fill(idea);
  await page
    .getByRole("button", { name: /Build my app/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/app\/p\/(?!new\b)\w+\/questions(\?|$)/);
}

/** The accessibility problems that matter: serious and critical ones of WCAG A and AA. */
export async function seriousA11y(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(" | ")})`);
}

/** Collects what goes wrong in the page itself; expect it to be empty at the end. */
export function pageProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
}
