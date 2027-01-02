/**
 * What a failed `done` of a screen leaves for the conductor: which work the gate saw, how its own tests went, and the files of
 * the best try so far. A later try may be worse, and then the best one is what goes in (conductor/own-tests.ts).
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { OwnTests, TaskRecord } from '../contracts/index.ts';
import { workKey, writeAtomic } from '../core/index.ts';
import type { GateDeps, Judgement } from './types.ts';

export async function remember(d: GateDeps, id: string, j: Judgement): Promise<void> {
  const task = d.state.task(id);
  if (!['screen', 'example'].includes(task.role) || task.change !== null) return;
  const of = workKey(task);
  const best = task.brief.kept as OwnTests | undefined;
  // with `tests`, everything before them passed: the checks, the build and the start test
  const better = j.tests && task.copy && j.tests.passed > (best?.passed ?? -1);
  const kept = better ? { kept: { ...j.tests, of, files: task.files, model_ops: task.model_ops, dir: await save(d, task) } } : {};
  await d.state.saveTask({ ...d.state.task(id), brief: { ...d.state.task(id).brief, gate_saw: of, last_tests: j.tests ? { ...j.tests, of } : undefined, ...kept } });
}

async function save(d: GateDeps, task: TaskRecord): Promise<string> {
  const dir = join(d.paths.state, 'kept', task.id, String(task.done_failures)); // not under trial/: that is emptied at every start
  for (const f of task.files) if (f.action === 'write') await writeAtomic(join(dir, f.path), await readFile(join(task.copy!, f.path)));
  return dir;
}
