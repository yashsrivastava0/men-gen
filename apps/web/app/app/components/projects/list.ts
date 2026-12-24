import type { SavedProject } from "~/session/projects";
import { byLastMove, nameOf, standing } from "~/session/standing";
import type { ProjectSummary } from "~/session/status";
import type { SizeId } from "~/session/types";

/** What each project needs from the person, in the order it matters. */
export type GroupId = "you" | "mobigen" | "done";
export const GROUPS: readonly GroupId[] = ["you", "mobigen", "done"];

/** A line of the list: a project and where it stands. `gone`: just deleted, and it can still come back. */
export interface Entry {
  project: SavedProject;
  summary: ProjectSummary;
  gone?: boolean;
}

/** Search and filters appear from here on; fewer projects are seen at a glance. */
export const MANY = 9;

export interface Listing {
  /** The one thing to do next: what waits for the person, else what we are working on. */
  next: Entry | null;
  groups: Record<GroupId, Entry[]>;
  /** The untouched examples of a new list. */
  examples: Entry[];
  /** The person's own projects that are still there. */
  count: number;
}

/** Sorts the saved projects for the page. `gone` are deleted ones that keep their place for an undo. */
export function listing(
  projects: Record<string, SavedProject>,
  gone: readonly SavedProject[],
  now: number,
): Listing {
  const here = Object.values(projects);
  const left = gone.filter((p) => !projects[p.id]);
  const entries: Entry[] = [
    ...here.map((project) => ({ project, summary: standing(project, now) })),
    ...left.map((project) => ({ project, summary: standing(project, now), gone: true })),
  ].sort((a, b) => byLastMove(now)(a.project, b.project));
  const own = entries.filter((e) => !e.project.seeded);
  const next =
    own.find((e) => !e.gone && e.summary.turn === "you") ??
    own.find((e) => !e.gone && e.summary.turn === "mobigen") ??
    null;
  const groups: Record<GroupId, Entry[]> = { you: [], mobigen: [], done: [] };
  for (const e of own) if (e !== next) groups[e.summary.turn].push(e);
  return {
    next,
    groups,
    // small, medium, large, as they stand side by side
    examples: entries.filter((e) => e.project.seeded).sort((a, b) => bigness(a.summary) - bigness(b.summary)),
    count: own.filter((e) => !e.gone).length,
  };
}

const ORDER: Record<SizeId, number> = { small: 0, medium: 1, large: 2 };
const bigness = (s: ProjectSummary) => (s.size ? ORDER[s.size] : -1) * 1000 + (s.screens ?? 0);

/** Every word has to be somewhere: in the name, the idea, or what is going on ("clinic brief"). */
export function matches(e: Entry, query: string): boolean {
  const text = `${nameOf(e.project)} ${e.project.title} ${e.project.idea} ${e.summary.line} ${e.summary.size ?? ""}`;
  const known = plain(text);
  return plain(query)
    .split(/\s+/)
    .every((word) => known.includes(word));
}

/** Small letters, and without accents: "sao" finds "São". */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** The button of a project: what a press leads to. */
export function actionOf(s: ProjectSummary): string {
  if (s.failed) return "See what happened";
  if (s.turn === "mobigen") return "See how it goes";
  if (s.turn === "done") return "Open the project";
  switch (s.step) {
    case "questions":
      return s.size || s.noSize ? "Answer the questions" : "Choose the size";
    case "brief":
      return "Read your Brief";
    case "research":
      return "Choose what to add";
    case "plan":
      return "Open your plan";
    case "build":
      return "Look at your app";
  }
}

/** One sentence about what that asks of the person, and what comes after it. */
export function meaningOf(s: ProjectSummary): string {
  if (s.failed) return "Your answers and everything finished so far are kept.";
  if (s.turn === "mobigen") return "It goes on without you. Nothing is approved in your place.";
  if (s.turn === "done")
    return s.step === "build" ? "Everything you approved is kept here." : "You can read it at any time.";
  switch (s.step) {
    case "questions":
      return s.size || s.noSize
        ? "Every answer changes the app. You can also let us decide the rest."
        : "It sets how many questions we ask and how much we plan.";
    case "brief":
      return "Read it, change what is not right, then approve it. Research comes next.";
    case "research":
      return "Say which suggestions go into your app. After that we write the plan.";
    case "plan":
      return "Look at every screen before any code is written. Then approve it, or ask for changes.";
    case "build":
      return "Try the screens. After your yes we build the data behind them.";
  }
}

/** "3 projects are waiting for you", for the tab and for screen readers. */
export function waitingText(n: number): string {
  if (n === 0) return "Nothing is waiting for you";
  return n === 1 ? "1 project is waiting for you" : `${n} projects are waiting for you`;
}
