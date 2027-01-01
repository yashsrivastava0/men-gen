/** Tries and their limits (design 4.13). A try is a failed `done`; crashes, outages and did-not-run never count. Pure. */
import type { FaultRecord, JobName, Settings, TaskRecord } from '../../contracts/index.ts';

export const mostTries = (t: TaskRecord): number => Math.max(0, ...Object.values(t.tries));

export type AfterTries =
  | { next: 'again' }
  | { next: 'strong' } // try 3: same task, copy and lease; new conversation, strong model
  | { next: 'tests'; faults: string[] } // the test or its starting state is wrong: tries given back
  | { next: 'book'; fault: FaultRecord }
  | { next: 'stand-in' }
  | { next: 'failed' };

export const canStandIn = (t: TaskRecord): boolean => t.screen !== null && ['example', 'screen'].includes(t.kind) && t.change === null;

/** `confirmed`: the test writer was asked about this task's tests once and left them as they are, so the tries count. */
export function afterTries(t: TaskRecord, faults: FaultRecord[], s: Settings, confirmed = false): AfterTries {
  const mine = faults.filter((f) => t.tries[f.id] !== undefined && f.status === 'open');
  const wrongTests = mine.filter((f) => f.sorted_as === 'test' || f.sorted_as === 'state');
  if (!confirmed && t.screen && wrongTests.length > 0 && t.role !== 'test-writer') return { next: 'tests', faults: wrongTests.map((f) => f.id) };
  const book = mine.find((f) => f.sorted_as === 'book');
  if (book) return { next: 'book', fault: book };
  const out = mostTries(t) >= s.tries.per_fault || t.done_failures >= s.tries.per_task;
  if (out) return { next: canStandIn(t) ? 'stand-in' : 'failed' };
  return mostTries(t) >= s.tries.per_fault - 1 ? { next: 'strong' } : { next: 'again' };
}

/** Two tries failed: the next one is the last, by the strong model, and is told so. */
export const thirdTry = (t: TaskRecord, s: Settings): boolean => mostTries(t) >= s.tries.per_fault - 1 && t.role !== 'reviewer';

export function jobFor(t: TaskRecord, s: Settings): JobName {
  return thirdTry(t, s) || (t.brief.strong === true && t.role !== 'reviewer') ? 'fixer-try3' : t.role;
}
