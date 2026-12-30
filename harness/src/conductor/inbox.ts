/** One queue of happenings, handled one at a time (design 4.1). An answer from an old attempt is dropped by its reader. */
import type { UserAction, WorkerResult } from '../contracts/index.ts';
import type { JobResult } from './decide/view.ts';

export type Happening =
  | { is: 'tick' }
  | { is: 'worker'; task: string; attempt: number; result: WorkerResult }
  | { is: 'job'; key: string; result: JobResult }
  | { is: 'user'; action: UserAction; answer: (said: { ok: boolean; say: string }) => void };

export class Inbox {
  private items: Happening[] = [];
  private wake: (() => void) | null = null;
  /** Set by the loop: something came while it was at rest. */
  onArrival: () => void = () => {};

  push(h: Happening): void {
    this.items.push(h);
    this.wake?.();
    this.onArrival();
  }

  next(): Happening | undefined {
    return this.items.shift();
  }

  get empty(): boolean {
    return this.items.length === 0;
  }

  /** Resolves when something arrives; `cancel` ends the wait. */
  arrival(): { promise: Promise<void>; cancel: () => void } {
    if (this.items.length) return { promise: Promise.resolve(), cancel: () => {} };
    let done: () => void = () => {};
    const promise = new Promise<void>((resolve) => (done = resolve));
    this.wake = done;
    return { promise, cancel: () => { if (this.wake === done) this.wake = null; done(); } };
  }
}
