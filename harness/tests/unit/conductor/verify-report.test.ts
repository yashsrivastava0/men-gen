/** A fault found by the check of the whole app gets a report like any other (requirement 15). */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { FaultRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { faultsOf, report } from '../../../src/checks/faults.ts';
import { runSkeleton } from '../../../src/conductor/effects/skeleton.ts';
import { runVerify } from '../../../src/conductor/effects/verify.ts';
import type { Parts } from '../../../src/conductor/parts.ts';

it('has the console lines, a picture, the last change and what was tried before', async () => {
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'verify-')), 'app');
  const faults: FaultRecord[] = [];
  const tasks = [{ id: 'tsk_1', title: 'Order screen', status: 'done', brief: {}, outcome: null, files: [{ path: 'frontend/screens/SCR-001/Screen.tsx', action: 'write' }] }] as unknown as TaskRecord[];
  const p = {
    tasks: { now: () => '2026-01-01T00:00:00Z' }, memory: { model: { screens: {} } },
    d: {
      paths, config: { settings: { tries: { per_fault: 3 } } },
      state: {
        faults: () => faults, saveFault: async (f: FaultRecord) => void faults.splice(0, faults.length, ...faults.filter((x) => x.id !== f.id), f), emit: () => {}, log: () => {},
        tasks: () => tasks, changes: () => [], publications: () => [{ state: 'recorded', commit: 'c1', tasks: ['tsk_1'] }], verifications: () => [], addVerifications: async () => {},
      },
      checks: { faultsOf, report: (f: FaultRecord, o: Parameters<typeof report>[1]) => report(f, o, 5, 0), fingerprint: async () => 'f' },
      trials: {
        buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ stop: async () => {} }), startTest: async () => [],
        runTests: async () => ({ verdict: 'fail', console: ['TypeError: tools is undefined'], results: [{ id: 'T-1', title: 'shows the list', screen: 'SCR-001', verdict: 'fail', unsteady: false, ms: 1, message: 'the list is empty', book_lines: [], guards: [] }] }),
        look: async () => ({ ok: true, picture: { mime: 'image/png', base64: Buffer.from('a picture').toString('base64') }, text: '', shot: null, problems: [] }),
      },
    },
  } as unknown as Parts;
  const job = { key: 'verify:1', kind: 'verify' as const, screens: ['SCR-001'] };
  await runVerify(p, job);
  const [first] = faults;
  const read = (id: string) => readFile(join(paths.logs, 'faults', `${id}.md`), 'utf8');
  for (const line of ['the list is empty', 'TypeError: tools is undefined', `picture: shots/SCR-001/${first!.id}.png`, 'last change: write frontend/screens/SCR-001/Screen.tsx', 'no earlier try']) expect(await read(first!.id)).toContain(line);
  expect(await readFile(join(paths.shots, 'SCR-001', `${first!.id}.png`), 'utf8')).toBe('a picture');

  // repaired, and it comes back: the report says what was tried
  faults.splice(0, 1, { ...first!, status: 'fixed' });
  tasks.push({ id: 'tsk_2', title: 'Repairing the order screen', status: 'done', brief: { faults: [first!.id] }, outcome: { say: 'reloaded on focus' }, files: [{ path: 'frontend/screens/SCR-001/Screen.tsx', action: 'write' }] } as unknown as TaskRecord);
  await runVerify(p, { ...job, key: 'verify:2' });
  const second = faults.find((f) => f.status === 'open')!;
  expect(second.id).not.toBe(first!.id);
  expect(await read(second.id)).toContain('try 1: Repairing the order screen: reloaded on focus');
});

it.each([['verify.json'], ['evidence/verify.json']])('the report of the checking step (%s, beside the book) is kept in spec/', async (at) => {
  const run = await mkdtemp(join(tmpdir(), 'run-'));
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'kept-')), 'app');
  await mkdir(join(run, 'book'), { recursive: true });
  await mkdir(join(run, 'evidence'), { recursive: true });
  await writeFile(join(run, 'book', 'records.json'), '{}');
  await writeFile(join(run, at), '{"schema":"spec.verify.v1","findings":[]}');
  const p = {
    memory: { model: { groups: { g: {} }, examples: ['SCR-001'], hard_screen: 'SCR-001' } },
    d: {
      paths, state: { publications: () => [], build: () => ({ book_dir: join(run, 'book') }) },
      workspace: { initLive: async () => {}, linkLibraries: async () => {} }, generators: {}, config: { settings: {} },
      models: { check: () => [{ id: 'SCR-001', at: 'here' }] }, // the job stops after the copy
    },
  } as unknown as Parts;
  await runSkeleton(p);
  expect(await readFile(join(paths.live, 'spec', 'records.json'), 'utf8')).toBe('{}');
  expect(await readFile(join(paths.live, 'spec', 'verify.json'), 'utf8')).toContain('spec.verify.v1');
});
