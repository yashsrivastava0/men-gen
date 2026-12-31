/** The owner's log drawer finds a screen or a task also on a line that names several. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import type { BuildPaths } from '../../../src/contracts/index.ts';
import { readLogs } from '../../../src/web/logs.ts';

let dir = '';
afterEach(() => rm(dir, { recursive: true, force: true }));

it('filters by screen and task, on one or on a list', async () => {
  dir = await mkdtemp(join(tmpdir(), 'logs-'));
  const rows = [{ seq: 1, screen: 'SCR-001', task: 'tsk_a' }, { seq: 2, screens: ['SCR-001', 'SCR-002'], tasks: ['tsk_b'] }, { seq: 3, screen: 'SCR-002' }];
  await writeFile(join(dir, 'build.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n'));
  const seqs = async (q: { screen?: string; task?: string }) => (await readLogs({ logs: dir } as BuildPaths, { source: 'build', lines: 10, ...q })).map((r) => r['seq']);
  expect(await seqs({ screen: 'SCR-001' })).toEqual([1, 2]);
  expect(await seqs({ screen: 'SCR-002' })).toEqual([2, 3]);
  expect(await seqs({ task: 'tsk_b' })).toEqual([2]);
});
