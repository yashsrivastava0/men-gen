/** Forms the next batch from the waiting tasks. No clock and no state of its own (design 4.12, forming a batch). */
import type { TaskRecord } from '../contracts/index.ts';
import { goesAlone, ownScreens, testedScreens, testsClash } from './kinds.ts';

export interface Waiting { task: TaskRecord; since: number }
export interface BatchRules { max: number; fillMs: number; maxWaitMs: number }
export type BatchChoice = { kind: 'none' } | { kind: 'wait'; ms: number } | { kind: 'go'; batch: TaskRecord[] };

/** `more`: something is still being written that may join; without it there is nothing to wait for (S8). */
export function formBatch(
  waiting: Waiting[], now: number, rules: BatchRules, overlaps: (a: string[], b: string[]) => boolean, more = true,
): BatchChoice {
  const late = waiting.filter((w) => now - w.since >= rules.maxWaitMs).sort((a, b) => a.since - b.since);
  // workers wait on shared changes, so they go first, but never before a task that waited too long
  const first = late[0] ?? waiting.find((w) => goesAlone(w.task)) ?? waiting[0];
  if (!first) return { kind: 'none' };
  const lead = testsOf(first, waiting) ?? first;
  if (goesAlone(lead.task)) return { kind: 'go', batch: [lead.task] };

  const batch = [lead];
  for (const next of [...late, ...waiting.filter((w) => !late.includes(w))]) {
    if (batch.length >= rules.max) break;
    if (batch.includes(next) || goesAlone(next.task) || testsOf(next, waiting)) continue;
    if (batch.some((b) => testsClash(b.task, next.task) || overlaps(b.task.lease, next.task.lease))) continue;
    batch.push(next);
  }
  const waited = now - Math.min(...batch.map((b) => b.since));
  if (more && batch.length < rules.max && waited < rules.fillMs) return { kind: 'wait', ms: rules.fillMs - waited };
  return { kind: 'go', batch: batch.map((b) => b.task) };
}

/** The waiting change to this screen's tests, which must be published before the screen. */
function testsOf(item: Waiting, waiting: Waiting[]): Waiting | undefined {
  const screens = ownScreens(item.task);
  if (!screens.length) return undefined;
  return waiting.find((w) => w !== item && testedScreens(w.task).some((s) => screens.includes(s)));
}
