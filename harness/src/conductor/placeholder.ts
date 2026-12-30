/** A screen that could not be built says so in one plain sentence and keeps its way-out buttons (design 7.17). */
import { join } from 'node:path';
import { sha256, writeAtomic } from '../core/index.ts';
import type { Parts } from './parts.ts';

export async function submitPlaceholder(p: Parts, id: string, say: string, byUser = false): Promise<void> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  const screen = task.screen!;
  const path = `frontend/screens/${screen}/Screen.tsx`;
  const source = d.generators.placeholder(p.memory.model!, screen, say);
  if (!(await d.state.leases.grant(id, task.lease))) return; // held by another task: asked again on the next tick
  const copy = task.copy ?? (await d.workspace.makeCopy(task));
  await writeAtomic(join(copy, path), source);
  // Everything else the worker wrote for this screen goes away with it.
  const others = task.files.filter((f) => f.path !== path && f.action === 'write').map((f) => ({ path: f.path, action: 'delete' as const, sha256: null }));
  await tasks.patch(id, {
    status: 'publishing', step: 'publishing', copy, holds_lease: true, files: [{ path, action: 'write', sha256: sha256(source) }, ...others],
    outcome: { kind: 'placeholder', say, notes: null, commit: null }, brief: { ...task.brief, placeholder: true, by_user: byUser },
  });
}
