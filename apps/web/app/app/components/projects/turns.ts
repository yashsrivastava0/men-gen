import type { SavedProject } from "~/session/projects";
import type { Turn } from "~/session/reducer";
import { nameOf, standing } from "~/session/standing";

/** Something we were working on has come to the person, or is finished. */
export interface News {
  id: string;
  name: string;
  line: string;
  href: string;
}

/**
 * Compares where the projects stand with where they stood. Only a turn that passes from us to the person is
 * news: not what they did themselves, and not a project that is new in this tab.
 */
export function newsOf(
  projects: Record<string, SavedProject>,
  before: ReadonlyMap<string, Turn>,
  now: number,
): { news: News[]; turns: Map<string, Turn> } {
  const news: News[] = [];
  const turns = new Map<string, Turn>();
  for (const p of Object.values(projects)) {
    const s = standing(p, now);
    turns.set(p.id, s.turn);
    if (before.get(p.id) === "mobigen" && s.turn !== "mobigen")
      news.push({ id: p.id, name: nameOf(p), line: s.line, href: `/app/p/${p.id}/${s.step}` });
  }
  return { news, turns };
}

/** When the next closed project comes to the person by itself, or null. */
export function nextNews(projects: Record<string, SavedProject>, now: number): number | null {
  const times = Object.values(projects).flatMap((p) =>
    p.ahead && p.ahead.at > now && p.summary.turn === "mobigen" ? [p.ahead.at] : [],
  );
  return times.length > 0 ? Math.min(...times) : null;
}
