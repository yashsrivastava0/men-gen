import type { DemoProject, Stage } from "~/demo/projects";
import type { Scenario } from "~/demo/types";

/**
 * How long ago, in plain words: "just now", "2 minutes ago", "yesterday", "3 weeks ago", then a
 * date ("4 Nov 2026"). An unreadable time gives "".
 */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const ms = now.getTime() - then.getTime();
  if (Number.isNaN(ms)) return "";
  const s = Math.max(0, Math.round(ms / 1000));
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return plural(Math.max(1, m), "minute");
  const h = Math.floor(m / 60);
  if (h < 24) return plural(h, "hour");
  const d = Math.floor(h / 24);
  if (d === 1) return "yesterday";
  if (d < 7) return plural(d, "day");
  if (d < 30) return plural(Math.floor(d / 7), "week");
  return then.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/** The colour of each stage's dot (design tokens), from "your turn" to "done". */
export const STAGE_TONE: Record<Stage, string> = {
  interview: "var(--color-sky)",
  brief: "var(--color-sun)",
  research: "var(--color-leaf)",
  plan: "var(--color-warn)",
  handoff: "var(--color-ok)",
};

/** True when the project waits for the person to approve something (the Brief or the Plan). */
export function waitsForApproval(project: Pick<DemoProject, "stage" | "briefApproval" | "planApproval">) {
  return (
    (project.stage === "brief" && !project.briefApproval) ||
    (project.stage === "plan" && !project.planApproval)
  );
}

/**
 * What the small phone on a project card shows. During the questions the app is only partly
 * drawn: the screen and the number of parts of the last answered question (the same rule as the
 * workspace). Every later stage shows the scenario's main screen, complete.
 */
export function cardPreview(
  project: Pick<DemoProject, "stage" | "answers">,
  scenario: Pick<Scenario, "heroScreen" | "questions">,
): { screenId: string; reveal?: number } {
  if (project.stage !== "interview") return { screenId: scenario.heroScreen };
  const answered = scenario.questions.filter((q) => q.id in project.answers);
  const last = answered[answered.length - 1];
  const first = scenario.questions[0];
  if (!last) return { screenId: first?.screen ?? scenario.heroScreen, reveal: 1 };
  return { screenId: last.screen ?? scenario.heroScreen, reveal: last.reveal };
}

/** Newest first. */
export function sortByUpdated<T extends Pick<DemoProject, "updatedAt">>(projects: T[]): T[] {
  return [...projects].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
