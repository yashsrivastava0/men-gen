/** The page and the honest report say "placeholder" for what the app has now, not for what the newest task did. */
import { expect, it } from 'vitest';
import type { ChangeRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { live, newDisk, play } from './pretend.ts';

it('a held change leaves the placeholder, and an editor that landed takes it away', async () => {
  const l = live(newDisk(), { gate: (key) => key !== 'screen:SCR-003' });
  await play(l);
  const shown = () => {
    const page = l.conductor.snapshot();
    return [page.tiles.find((t) => t.screen === 'SCR-003')!.state, page.honest.placeholders.map((p) => p.split(':')[0])];
  };
  const hole = ['placeholder', ['Screen SCR-003']];
  expect(shown()).toEqual(hole);
  const first = l.disk.tasks.find((t) => t.brief.key === 'screen:SCR-003')!;
  const add = (more: Partial<TaskRecord>) => l.disk.tasks.push({ ...first, outcome: null, brief: { key: more.id }, ...more });

  // a held change's worker finished the screen, or was cancelled: both on the change's own copy
  l.disk.changes.push({ id: 'chg_1', status: 'held' } as ChangeRecord);
  add({ id: 'tsk_held', status: 'done', change: 'chg_1' });
  expect(shown()).toEqual(hole);
  add({ id: 'tsk_dropped', status: 'cancelled', change: 'chg_1' });
  expect(shown()).toEqual(hole);

  // an editor of a change that landed wrote it
  l.disk.changes.push({ id: 'chg_2', status: 'done' } as ChangeRecord);
  add({ id: 'tsk_editor', kind: 'change', screen: null, status: 'done', change: 'chg_2', files: [{ path: 'frontend/screens/SCR-003/Screen.tsx', action: 'write', sha256: null }] });
  expect(shown()).toEqual(['done', []]);
});
