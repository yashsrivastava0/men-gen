/** The workers at work now, and the seats they hold. Only in memory: after a crash there are none. */
import type { JobName, StateStore, WorkerHandle } from '../contracts/index.ts';
import type { Flight } from './decide/view.ts';

interface Entry extends Flight { handle: WorkerHandle | null; seatWaiters: (() => void)[]; stopped: 'stop' | 'cancel' | null }

export class Flights {
  private readonly entries = new Map<string, Entry>();
  private readonly state: StateStore;
  constructor(state: StateStore) {
    this.state = state;
  }

  add(task: string, attempt: number, job: JobName): void {
    this.entries.set(task, { task, attempt, role: this.state.task(task).role, job, seat: true, wantsSeat: false, handle: null, seatWaiters: [], stopped: null });
  }
  attach(task: string, attempt: number, handle: WorkerHandle): void {
    const e = this.entries.get(task);
    if (e?.attempt === attempt) e.handle = handle;
  }
  has(task: string): boolean {
    return this.entries.has(task);
  }
  /** Workers that go on by themselves. One that waits for a person's answer does not count. */
  get active(): number {
    return [...this.entries.values()].filter((e) => this.state.task(e.task).status !== 'needs_user').length;
  }
  attemptOf(task: string): number | null {
    return this.entries.get(task)?.attempt ?? null;
  }
  stoppedBy(task: string): 'stop' | 'cancel' | null {
    return this.entries.get(task)?.stopped ?? null;
  }
  end(task: string): void {
    this.release(task);
    this.entries.delete(task);
  }

  /** A task that waits for an answer or the gate gives its seat back (design 4.5). */
  list(): Flight[] {
    for (const e of this.entries.values()) {
      if (['waiting', 'publishing', 'needs_user'].includes(this.state.task(e.task).status)) e.seat = false;
    }
    return [...this.entries.values()].map(({ task, attempt, role, job, seat, wantsSeat }) => ({ task, attempt, role, job, seat, wantsSeat }));
  }

  /** Called between turns: a worker that gave its seat back waits here for a new one. */
  async needSeat(task: string, tell: () => void): Promise<void> {
    const e = this.entries.get(task);
    if (!e || e.seat) return;
    e.wantsSeat = true;
    await new Promise<void>((resolve) => { e.seatWaiters.push(resolve); tell(); });
  }
  release(task: string): void {
    const e = this.entries.get(task);
    if (!e) return;
    e.seat = true;
    e.wantsSeat = false;
    for (const go of e.seatWaiters.splice(0)) go();
  }

  pauseAll(): void {
    for (const e of this.entries.values()) { e.handle?.pause(); this.release(e.task); }
  }
  async stop(task: string, why: 'stop' | 'cancel'): Promise<void> {
    const e = this.entries.get(task);
    if (!e) return;
    e.stopped = why;
    this.release(task);
    await e.handle?.stop();
  }
  async stopAll(): Promise<void> {
    await Promise.all([...this.entries.keys()].map((t) => this.stop(t, 'stop')));
  }
}
