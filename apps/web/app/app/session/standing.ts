import type { SavedProject } from "./projects";
import type { ProjectSummary } from "./status";

/*
 * Where the saved projects stand, read from what is saved and nothing else: no recording, no director. The
 * homepage uses it too, so this file stays small.
 */

export const nameOf = (p: Pick<SavedProject, "name" | "title">): string => p.name || p.title || "New app";

/** Where a project stands by now, also when it went on by itself since it was last open. */
export const standing = (p: SavedProject, now: number): ProjectSummary =>
  p.ahead && p.ahead.at <= now ? p.ahead.summary : p.summary;

/** When something last happened in it: the person did something or read it, or it began to wait for them. */
export const lastMove = (p: SavedProject, now: number): number =>
  Math.max(p.updatedAt, p.seen.at, p.ahead && p.ahead.at <= now ? p.ahead.at : 0);

/** The newest first. */
export const byLastMove =
  (now: number) =>
  (a: SavedProject, b: SavedProject): number =>
    lastMove(b, now) - lastMove(a, now);

/** The person's own project that waits for them, the newest first. The untouched examples of a list never do. */
export function nextWaiting(projects: Record<string, SavedProject>, now: number): SavedProject | null {
  const waiting = Object.values(projects).filter((p) => !p.seeded && standing(p, now).turn === "you");
  return waiting.sort(byLastMove(now))[0] ?? null;
}
