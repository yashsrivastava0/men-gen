/** One line of the report. A check that found nothing passes; places are cut to five. */
import type { IntakeItem } from '../../contracts/index.ts';

export function item(id: string, level: IntakeItem['level'], places: string[], say: string, todo: string, good: string): IntakeItem {
  if (places.length === 0) return { id, level, verdict: 'pass', say: good };
  return { id, level, verdict: 'fail', count: places.length, say, do: todo, places: places.slice(0, 5) };
}

export const notRun = (id: string, level: IntakeItem['level'], why: string, todo?: string): IntakeItem =>
  ({ id, level, verdict: 'did-not-run', say: why, ...(todo ? { do: todo } : {}) });

export function twice(names: string[]): string[] {
  const seen = new Set<string>();
  return [...new Set(names.filter((n) => (seen.has(n) ? true : (seen.add(n), false))))];
}
