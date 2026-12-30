/** The tasks that wait for the gate, and the promise each `done` waits on. */
import type { GateVerdict, TaskRecord } from '../contracts/index.ts';
import type { Waiting } from './batch.ts';

/** Held: plain live is broken (or a starting state is missing), so nobody can be judged until live or the fault changes. */
export interface Hold { fault: string; live: string }
interface Item { task: string; since: number; hold: Hold | null; answer: Promise<GateVerdict>; resolve(v: GateVerdict): void; heard: boolean }

export class GateQueue {
  private items = new Map<string, Item>();

  add(task: string, since: number, heard = true): Promise<GateVerdict> {
    const known = this.items.get(task);
    if (known) {
      known.heard ||= heard;
      return known.answer;
    }
    let resolve: (v: GateVerdict) => void = () => {};
    const answer = new Promise<GateVerdict>((r) => (resolve = r));
    this.items.set(task, { task, since, hold: null, answer, resolve, heard });
    return answer;
  }
  settle(task: string, verdict: GateVerdict): void {
    this.items.get(task)?.resolve(verdict);
    this.items.delete(task);
  }
  has(task: string): boolean {
    return this.items.has(task);
  }
  /** false: put back by recovery, no worker listens */
  isHeard(task: string): boolean {
    return this.items.get(task)?.heard ?? false;
  }
  hold(task: string, hold: Hold): void {
    const item = this.items.get(task);
    if (item) item.hold = hold;
  }
  releaseHolds(stillHeld: (hold: Hold) => boolean): void {
    for (const item of this.items.values()) if (item.hold && !stillHeld(item.hold)) item.hold = null;
  }
  heldTasks(): { task: string; hold: Hold }[] {
    return [...this.items.values()].flatMap((i) => (i.hold ? [{ task: i.task, hold: i.hold }] : []));
  }
  ready(taskOf: (id: string) => TaskRecord): Waiting[] {
    return [...this.items.values()].filter((i) => !i.hold).map((i) => ({ task: taskOf(i.task), since: i.since }));
  }
  get length(): number {
    return this.items.size;
  }
}
