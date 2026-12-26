/** The questions a reviewer must answer one by one (design 7.19). A task may bring its own list in `brief.questions`. */
import type { TaskRecord } from '../../contracts/index.ts';

const COUNT = 9;

export function questionsOf(task: TaskRecord): string[] {
  const own = task.brief.questions;
  if (Array.isArray(own) && own.length) return own.map((q, i) => (q && typeof q === 'object' && 'id' in q ? String(q.id) : String(i + 1)));
  return Array.from({ length: COUNT }, (_, i) => String(i + 1));
}

export const questionKey = (q: unknown): string => String(q ?? '').trim().replace(/^q(?:uestion)?\s*/i, '').replace(/[.:].*$/, '').trim();
