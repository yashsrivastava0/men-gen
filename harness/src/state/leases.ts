/** Who may write where (design 4.10). A task gets all its paths or none. The task records are the truth, this file a copy. */
import type { LeaseBook, TaskRecord } from '../contracts/index.ts';
import { FINAL_STATUSES } from '../contracts/index.ts';
import { HarnessError, SerialQueue, contains, samePathKey, writeAtomic } from '../core/index.ts';
import { readRecord, textOf } from './records.ts';

/** One spelling for each path: one Unicode form, lower case, folders end with "/". Links are followed by the file tools. */
function norm(path: string): string {
  const key = samePathKey(path);
  if (key === '' || key === '.' || key === './') throw new HarnessError('bad_args', 'A lease names a folder or a file inside the app, never the whole app.');
  return key;
}
const overlap = (a: string, b: string): boolean => contains(a, b) || contains(b, a);
const holds = (t: TaskRecord): boolean => t.holds_lease && t.lease.length > 0 && !FINAL_STATUSES.includes(t.status) && t.status !== 'blocked';

export function createLeases(path: string, onConflict: (say: string) => void): LeaseBook & { load(tasks: TaskRecord[]): Promise<void>; idle(): Promise<unknown> } {
  const held = new Map<string, string[]>();
  const queue = new SerialQueue();
  const save = (): Promise<void> => {
    const text = textOf(Object.fromEntries(held));
    return queue.run(() => writeAtomic(path, text));
  };
  const isFree = (paths: string[], exceptTask?: string): boolean => {
    const wanted = paths.map(norm);
    for (const [task, have] of held) {
      if (task !== exceptTask && wanted.some((w) => have.some((h) => overlap(w, h)))) return false;
    }
    return true;
  };
  /** When two records claim one path (a crash between two saves), the one in leases.json wins, then the newer record. */
  const fill = (tasks: TaskRecord[], written: Set<string>): void => {
    held.clear();
    const order = tasks.filter(holds).sort((a, b) => Number(written.has(b.id)) - Number(written.has(a.id)) || (a.updated < b.updated ? 1 : -1));
    for (const task of order) {
      if (isFree(task.lease)) held.set(task.id, task.lease.map(norm));
      else onConflict(`Task ${task.id} says it holds ${task.lease.join(', ')}, but another task holds it too. It has to ask again.`);
    }
  };

  return {
    overlaps: (a, b) => a.map(norm).some((x) => b.map(norm).some((y) => overlap(x, y))),
    isFree,
    async grant(task, paths) {
      if (!isFree(paths, task)) return false; // decided and written down in one step: no other grant can come between
      const before = held.get(task);
      if (paths.length > 0) held.set(task, paths.map(norm));
      else held.delete(task);
      try {
        await save();
      } catch (error) {
        if (before) held.set(task, before);
        else held.delete(task);
        throw error;
      }
      return true;
    },
    async release(task) {
      if (held.delete(task)) await save();
    },
    holderOf(at) {
      for (const [task, have] of held) if (have.some((h) => contains(h, at))) return task;
      return null;
    },
    covers: (lease, at) => lease.some((l) => contains(norm(l), at)),
    async rebuild(tasks) {
      fill(tasks, new Set(held.keys()));
      await save();
    },
    async load(tasks) {
      const written = await readRecord<Record<string, string[]>>(path).catch(() => null); // damaged: the records are the truth
      fill(tasks, new Set(Object.keys(written ?? {})));
    },
    idle: () => queue.idle(),
  };
}
