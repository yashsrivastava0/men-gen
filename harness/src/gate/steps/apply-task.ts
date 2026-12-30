/** Step 3 and 4: one task's recorded files or model operations as its own commit in staging (design 4.12). */
import { exists, messageOf, writeAtomic, canonicalJson } from '../../core/index.ts';
import { join } from 'node:path';
import type { AppModel, OpActor, SharedNote, TaskRecord } from '../../contracts/index.ts';
import type { GateDeps } from '../types.ts';
import { isPicture, isSharedChange } from '../kinds.ts';
import { sharedNote } from '../notes.ts';
import { changesOf } from '../requests.ts';

export type Applied =
  | { kind: 'ok'; commit: string; model: AppModel; note: SharedNote | null }
  | { kind: 'conflict'; why: string }
  | { kind: 'harness'; why: string };

export async function applyTask(d: GateDeps, task: TaskRecord, model: AppModel, base: string, revision: number): Promise<Applied> {
  const outside = task.files.filter((f) => !isPicture(f) && !d.state.leases.covers(task.lease, f.path));
  if (outside.length) return { kind: 'harness', why: `These files are outside the task's folders: ${outside.map((f) => f.path).join(', ')}` };
  if (task.files.length && !task.holds_lease) return { kind: 'harness', why: 'The task no longer holds its folders.' };
  const from = task.copy;
  if (task.files.length && !from) return { kind: 'harness', why: 'The task has files but no copy.' };
  if (from) for (const f of task.files) {
    if (f.action === 'write' && !(await exists(join(from, f.path)))) return { kind: 'harness', why: `${f.path} is on the task's list but not in its copy.` };
  }
  const trailers = { 'Task-ID': task.id, Screen: task.screen ?? (task.screens.join(' ') || 'none'), Attempt: String(task.attempt) };
  if (task.files.length) {
    if (!task.base_commit) return { kind: 'conflict', why: 'The copy has no known starting point.' };
    const moved = task.base_commit === base ? [] : await d.workspace.changedPaths(d.paths.live, task.base_commit, base);
    const names = new Set(task.files.map((f) => f.path.toLowerCase()));
    const both = moved.filter((m) => names.has(m.path.toLowerCase()));
    if (both.length) return { kind: 'conflict', why: `The published app changed these files meanwhile: ${both.map((b) => b.path).join(', ')}` };
    // a shared fixer's requests each get a commit of their own; what no request claims goes into the task's commit
    const changes = changesOf(task);
    const apart = changes.length > 1 ? changes.filter((c) => c.files.length) : [];
    for (const c of apart) {
      await d.workspace.applyFiles(from!, d.paths.staging, c.files);
      await d.workspace.commitAll(d.paths.staging, `${task.role}: ${c.key}`, { ...trailers, Request: c.requests.join(' ') });
    }
    await d.workspace.applyFiles(from!, d.paths.staging, task.files.filter((f) => !apart.some((c) => c.files.includes(f))));
  }
  let now = model;
  if (task.model_ops.length) {
    const result = d.models.apply(model, task.model_ops, {
      actor: ACTORS[task.role] ?? 'code', by: task.change ?? task.id,
      add_only: task.change === null && (task.phase === '3' || task.phase === '4'), user_change: task.change !== null,
    });
    if (!result.ok) return { kind: 'conflict', why: `Model operation ${result.at + 1} no longer fits the newest app model (${result.code}): ${result.why}` };
    now = result.model;
    try {
      await d.models.save(d.paths.staging, now);
      await d.generators.generate(now, d.paths.staging);
      await d.generators.seed(now, d.paths.staging);
    } catch (error) {
      return { kind: 'conflict', why: `The files made from the app model could not be written: ${messageOf(error)}` };
    }
  }
  const shared = isSharedChange(task);
  const note = shared ? sharedNote(d, task, revision) : null;
  if (note) await writeAtomic(join(d.paths.staging, 'shared/changes', `${revision}.json`), canonicalJson(note));
  const commit = await d.workspace.commitAll(d.paths.staging, `${task.role}: ${task.title}`, {
    ...trailers, Revision: String(note ? revision : d.state.build().shared_revision),
  });
  return { kind: 'ok', commit, model: now, note };
}

const ACTORS: Partial<Record<TaskRecord['role'], OpActor>> = {
  'art-director': 'art-director', rules: 'rules', 'shared-fixer': 'shared-fixer', editor: 'editor',
};
