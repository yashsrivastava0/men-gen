/**
 * "Build backend" can finish when a screen is a placeholder: a journey that cannot be tried is named as not run, never as
 * passed, and the other proofs still decide the switch. The real switch of src/backend; stand-ins for the runs.
 */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createBackend } from '../../../src/backend/index.ts';
import { backendPart, type JoinDeps } from '../../../src/compose/backend-join.ts';
import { placeholderScreens } from '../../../src/conductor/effects/verify.ts';
import type { BuildRecord, ChangeRecord, TaskRecord, Verdict } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';

/** An app server that only remembers what a journey asked of it, and has two demo people of one role. */
let server: Server;
let url = '';
let logged: unknown[] = [];
beforeAll(async () => {
  server = createServer((q, r) => {
    r.setHeader('content-type', 'application/json');
    const users = [{ id: 'USR-1', name: 'A', role: 'member' }, { id: 'USR-2', name: 'B', role: 'member' }];
    r.end(JSON.stringify(q.url === '/__test/calls' ? logged : q.url === '/__demo/users' ? users : { now: '2026-01-01T00:00:00Z' }));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => void server.close());

const walk = (name: string, ...screens: string[]) => ({ name, done_when: [], steps: screens.map((screen) => ({ screen })) });
const read = (method: string, sign_in: boolean, required = false) => ({ method, sign_in, in: required ? { id: { required: true, of: '' } } : {} });

interface Script { placeholders?: string[]; written?: string[]; journeys?: Record<string, ReturnType<typeof walk>>; results?: Verdict; log?: unknown[] }

const MOVED = '3 values that a newer version added stay in the saved file.';

async function joinWith(s: Script) {
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'joinh-')), 'app');
  const journeys = s.journeys ?? { 'FLW-001': walk('Borrow', 'SCR-001'), 'FLW-002': walk('Return', 'SCR-001', 'SCR-002'), 'FLW-003': walk('Sign out', 'SCR-001') };
  for (const id of s.written ?? ['FLW-001', 'FLW-002']) {
    const file = join(paths.live, 'tests', 'journeys', id, 'journey.spec.ts');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, '');
  }
  await mkdir(join(paths.data, 'v1'), { recursive: true });
  await writeFile(join(paths.data, 'v1', 'store.json'), '{}');
  logged = s.log ?? [{ n: 1, call: 'listTools', user: 'USR-1', values: {} }];
  const tasks = new Map<string, TaskRecord>();
  for (const screen of s.placeholders ?? ['SCR-002']) tasks.set(screen, { id: screen, kind: 'screen', screen, status: 'placeholder', brief: {}, change: null, files: [] } as unknown as TaskRecord);
  const build = { store: 'memory', app_version: 'v1' } as BuildRecord;
  const state = {
    build: () => build, saveBuild: async (c: Partial<BuildRecord>) => Object.assign(build, c), log: () => {}, tasks: () => [...tasks.values()], changes: () => [],
    task: (id: string) => tasks.get(id)!, saveTask: async (t: TaskRecord) => void tasks.set(t.id, t), faults: () => [], saveFault: async () => {},
    say: async (m: { text: string }) => void said.push(m.text),
  };
  const said: string[] = [];
  const walked: string[][] = [];
  const compared: { call: string; user: string | null }[][] = [];
  const real = createBackend({ processes: {} as never, state: state as never });
  const part = backendPart({
    paths, state: state as never,
    workspace: { makeCopy: async () => mkdtemp(join(tmpdir(), 'copy-')), head: async () => 'c' } as never,
    models: { load: async () => ({ journeys, things: {}, calls: { listTools: read('GET', true), oneTool: read('GET', true, true), addTool: read('POST', true), about: read('GET', false) } }) } as never,
    trials: {
      buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ url, stop: async () => {} }),
      runUnits: async () => ({ verdict: 'pass', results: [], console: [] }),
      // a journey over a placeholder cannot be walked: run, it fails like a broken app
      runTests: async (_: unknown, o: { journeys?: string[] }) => {
        walked.push(o.journeys ?? []);
        const verdict = o.journeys?.includes('FLW-002') && (s.placeholders ?? ['SCR-002']).length ? 'fail' : s.results ?? 'pass';
        return { verdict, console: [], results: verdict === 'pass' ? [] : [{ id: 'FLW-002', title: 'Return', screen: null, verdict, message: 'the button is not there' }] };
      },
    } as never,
    gate: { submit: async () => ({ verdict: 'pass', text: '', faults: [], commit: 'c' }), stopPreview: async () => {}, startPreview: async () => ({ url }) },
    backend: {
      ...real,
      migrate: async () => ({ status: 'ok', files: [] }) as never,
      prove: async () => ({ verdict: 'pass', say: '', tests: 3 }),
      sameAnswers: async (o) => (compared.push(o.calls), { verdict: o.calls.length ? 'pass' : 'did-not-run', compared: o.calls.length, first: null, say: '' }),
      restarts: async () => ({ verdict: 'pass', say: '', tests: 1 }),
      moveData: async () => ({ ok: true, counts: {}, different: [], say: MOVED }),
    },
    newTask: async (t) => { const made = { id: 'tsk_tables', status: 'running', ...t } as TaskRecord; tasks.set(made.id, made); return made; },
  } satisfies Partial<JoinDeps> as JoinDeps);
  return { answer: await part.join(), build, walked, compared, said };
}

it('walks what can be walked, names the rest as not run, and switches', async () => {
  const { answer, build, walked, said } = await joinWith({});
  expect(said).toEqual([expect.stringContaining(MOVED)]); // the person is told, not only the log
  expect(walked).toEqual([['FLW-001'], ['FLW-001']]); // once on each store, and only the one that can be tried
  expect(answer).toMatchObject({ ok: true });
  expect(build.store).toBe('pg');
  expect(answer.not_run).toEqual([
    { journey: 'FLW-002', why: 'it walks over SCR-002, which is not built' },
    { journey: 'FLW-003', why: 'no test was written for it' },
  ]);
});

it('switches when no journey can be tried, and compares the reads that need no input instead', async () => {
  const { answer, build, walked, compared } = await joinWith({ journeys: { 'FLW-002': walk('Return', 'SCR-002') }, log: [] });
  expect(walked).toEqual([]);
  expect(compared).toEqual([[{ call: 'listTools', user: 'USR-2', values: {} }, { call: 'about', user: null, values: {} }]]);
  expect([answer.ok, build.store, answer.not_run?.map((n) => n.journey)]).toEqual([true, 'pg', ['FLW-002']]);
});

it('switches when no journey can be walked and some have no test, and tells the person which are not proven', async () => {
  const { answer, build, walked, said } = await joinWith({ written: ['FLW-002'] }); // FLW-002 walks over the placeholder
  expect([answer.ok, build.store, walked]).toEqual([true, 'pg', []]);
  expect(said).toEqual([expect.stringMatching(/Not proven on the database: .*no test was written for “Borrow”, “Sign out”/)]);
  expect(answer.not_run?.map((n) => n.journey)).toEqual(['FLW-001', 'FLW-002', 'FLW-003']); // recorded as not run, never as passed
});

it('a journey that can be tried and did not run still stops the switch', async () => {
  const { answer, build } = await joinWith({ results: 'did-not-run' });
  expect([answer.ok, build.store]).toEqual([false, 'memory']);
  expect(answer.say).toContain('Not tried yet: the journeys on the database.');
});

it('a screen that was built after its placeholder is walked again', async () => {
  const { answer, walked } = await joinWith({ placeholders: [], written: ['FLW-001', 'FLW-002', 'FLW-003'] });
  expect(walked[0]).toEqual(['FLW-001', 'FLW-002', 'FLW-003']);
  expect([answer.ok, answer.not_run]).toEqual([true, undefined]);
});

it('a screen stops being a placeholder when a change that wrote it has landed, and not before', () => {
  const task = (more: Partial<TaskRecord>) => ({ kind: 'screen', screen: null, status: 'done', change: null, files: [], brief: {}, ...more }) as unknown as TaskRecord;
  const change = (id: string, status: string) => ({ id, status }) as unknown as ChangeRecord;
  const stuck = task({ screen: 'SCR-002', status: 'placeholder' });
  const held = task({ screen: 'SCR-002', change: 'chg_held' });
  const editor = task({ kind: 'change', change: 'chg_landed', files: [{ path: 'frontend/screens/SCR-002/index.tsx' }] as TaskRecord['files'] });
  const changes = [change('chg_held', 'held'), change('chg_landed', 'done')];
  expect([...placeholderScreens([stuck, held], changes)]).toEqual(['SCR-002']);
  expect([...placeholderScreens([stuck, editor], changes)]).toEqual([]);
  // the change was tried again and landed without rewriting the screen: its first try says nothing about the app
  const earlier = { screen: 'SCR-002', change: 'chg_landed', brief: { past: true } };
  expect([...placeholderScreens([task({ screen: 'SCR-002' }), task({ ...earlier, status: 'placeholder' })], changes)]).toEqual([]);
  expect([...placeholderScreens([stuck, task(earlier)], changes)]).toEqual(['SCR-002']);
});
