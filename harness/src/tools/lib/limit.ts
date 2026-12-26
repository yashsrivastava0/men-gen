/** A time limit that starts when the work starts, not while it waits for a free slot (design 5.3, rule 7). */
import { fail } from './errors.ts';
import type { Session } from './types.ts';

export async function within<T>(ms: number, outer: AbortSignal, work: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const timer = new AbortController();
  const signal = AbortSignal.any([outer, timer.signal]);
  let clock: NodeJS.Timeout | undefined;
  let stop: (() => void) | undefined;
  const late = new Promise<never>((_, reject) => {
    clock = setTimeout(() => {
      timer.abort();
      try { fail('timeout', `stopped after ${Math.round(ms / 1000)} s`, 'Ask for less at once, or go on without it.'); } catch (error) { reject(error); }
    }, ms);
    stop = () => reject(outer.reason);
    if (outer.aborted) stop();
    else outer.addEventListener('abort', stop, { once: true });
  });
  try {
    return await Promise.race([work(signal), late]);
  } finally {
    clearTimeout(clock);
    if (stop) outer.removeEventListener('abort', stop);
  }
}

/** One of the checks.max slots, for every check and every shell command. */
export async function withSeat<T>(s: Session, signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  const leave = await s.seats.take(signal);
  try { return await work(); } finally { leave(); }
}

/** Where tests and starting states come from: live, or the change copy inside a user's change (design 15, A2). */
export function testsDirOf(s: Session): string {
  const { state, paths } = s.deps;
  const task = state.task(s.taskId);
  const owner = task.change ? state.changes().find((c) => c.id === task.change)?.task : null;
  return (owner ? state.tasks().find((t) => t.id === owner)?.copy : null) ?? paths.live;
}

export function starts(name: string, text: string, verdict: string): string {
  return text.startsWith(`${name}:`) ? text : `${name}: ${verdict}\n${text}`;
}
