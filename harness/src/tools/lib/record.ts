/** The task's recorded list of files: the only thing ever published (design 5.5, A4). Saved before a tool answers. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RecordedFile, TaskRecord } from '../../contracts/index.ts';
import { samePathKey, SerialQueue, sha256 } from '../../core/index.ts';
import type { Session } from './types.ts';

const queues = new Map<string, SerialQueue>();

/** Reads the newest record, changes it and saves it; one at a time for each task. */
export function changeTask(s: Session, change: (task: TaskRecord) => Partial<TaskRecord>): Promise<void> {
  const queue = queues.get(s.taskId) ?? new SerialQueue();
  queues.set(s.taskId, queue);
  return queue.run(async () => {
    const task = s.deps.state.task(s.taskId);
    await s.deps.state.saveTask({ ...task, ...change(task), updated: s.deps.clock.now().toISOString() });
  });
}

const without = (files: RecordedFile[], paths: string[]) => {
  const keys = new Set(paths.map(samePathKey));
  return files.filter((f) => !keys.has(samePathKey(f.path)));
};

export async function recordWrites(s: Session, files: { path: string; sha256: string }[]): Promise<void> {
  if (!files.length) return;
  for (const f of files) s.versions.set(f.path, f.sha256);
  await changeTask(s, (t) => ({ files: [...without(t.files, files.map((f) => f.path)), ...files.map((f): RecordedFile => ({ ...f, action: 'write' }))].sort((a, b) => (a.path < b.path ? -1 : 1)) }));
}

/** A file this task itself created leaves the list; one that was there before is listed as deleted. */
export async function recordDelete(s: Session, path: string): Promise<void> {
  s.versions.delete(path);
  const { base_commit } = s.deps.state.task(s.taskId);
  const before = base_commit ? await s.deps.workspace.showFile(s.copy, base_commit, path).catch(() => '') : '';
  await changeTask(s, (t) => ({ files: [...without(t.files, [path]), ...(before === null ? [] : [{ path, action: 'delete' as const, sha256: null }])].sort((a, b) => (a.path < b.path ? -1 : 1)) }));
}

/** Model-written code may have touched a recorded file outside a tool: the list must say what is on disk now. */
export async function refreshRecorded(s: Session): Promise<void> {
  for (const file of s.deps.state.task(s.taskId).files) {
    const now = await readFile(join(s.copy, file.path)).then((b) => sha256(b), () => null);
    if (now === file.sha256) continue;
    if (now) await recordWrites(s, [{ path: file.path, sha256: now }]);
    else await recordDelete(s, file.path);
  }
}
