/** What a failed join hands back to be repaired: one problem for each proof that ran and failed. Stand-ins for the runs. */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { BuildRecord, FaultRecord, Problem, TaskRecord, Verdict } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { ready, type JoinEvidence, type Proof } from '../../../src/backend/join.ts';
import { backendPart, type JoinDeps } from '../../../src/compose/backend-join.ts';

let server: Server;
let url = '';
beforeAll(async () => {
  server = createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(q.url === '/__test/calls' ? [] : { now: '2026-01-01T00:00:00Z' })); });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(() => void server.close());

/** `journeys`: on the database; `without`: on the memory store */
interface Script { proofs?: Record<string, Verdict>; journeys?: Verdict; without?: Verdict; gate?: Verdict }

async function joinWith(s: Script) {
  const tasks = new Map<string, TaskRecord>();
  const faults: FaultRecord[] = [{ id: 'flt_gate', check: 'T-9', screen: 'SCR-002', message: 'the list is empty on the pg store', symbol: 'T-9', status: 'open' } as FaultRecord];
  const run = (verdict: Verdict) => ({ verdict, console: [], results: verdict === 'pass' ? [] : [{ id: 'J-1', title: 'borrow a tool', screen: 'SCR-002', verdict, message: 'the button stays grey' }] });
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'joinp-')), 'app');
  await mkdir(join(paths.live, 'tests', 'journeys'), { recursive: true });
  await writeFile(join(paths.live, 'tests', 'journeys', 'J-1.spec.ts'), '');
  const part = backendPart({
    paths,
    state: {
      build: () => ({ store: 'memory', app_version: 'v1' }) as BuildRecord, log: () => {}, tasks: () => [...tasks.values()].map((t) => ({ ...t, files: t.files ?? [] })), changes: () => [],
      task: (id: string) => tasks.get(id)!, saveTask: async (t: TaskRecord) => void tasks.set(t.id, t),
      faults: () => faults, saveFault: async (f: FaultRecord) => void faults.splice(faults.findIndex((x) => x.id === f.id), 1, f),
    } as never,
    workspace: { makeCopy: async () => { const dir = await mkdtemp(join(tmpdir(), 'copy-')); await mkdir(join(dir, 'backend'), { recursive: true }); return dir; }, head: async () => 'c' } as never,
    models: { load: async () => ({ journeys: { 'J-1': { name: 'Borrow' } }, things: {}, calls: {} }) } as never,
    trials: {
      buildWeb: async () => ({ ok: true, app: {} }), serve: async (_: unknown, o: { store: string }) => ({ url, store: o.store, stop: async () => {} }),
      runUnits: async () => ({ verdict: 'pass', results: [], console: [] }), runTests: async (app: { store: string }) => run((app.store === 'pg' ? s.journeys : s.without) ?? 'pass'),
    } as never,
    gate: { submit: async () => ({ verdict: s.gate ?? 'pass', text: 'the screens fail on the pg store', faults: s.gate === 'fail' ? ['flt_gate'] : [], commit: 'c' }), stopPreview: async () => {}, startPreview: async () => ({ url }) },
    backend: {
      migrate: async () => ({ status: 'ok', files: [] }),
      prove: async ({ proof }: { proof: string }) => ({ verdict: s.proofs?.[proof] ?? 'pass', say: `1 of 3 failed, first "${proof} keeps the order"`, tests: 3 }),
      sameAnswers: async () => ({ verdict: s.proofs?.['same_answers'] ?? 'pass', compared: 1, first: { index: 0, call: 'listTools', at: 'value.0', memory: 'saw', pg: 'drill' }, say: 'listTools answers differently on the database, at value.0.' }),
      restarts: async ({ how }: { how: string }) => ({ verdict: s.proofs?.[`restart_${how}`] ?? 'pass', say: `The rows of Tool are not the same after ${how}.`, tests: 1 }),
      switchStore: async (o: { evidence: JoinEvidence; excused: Proof[] }) => { const { blocked } = ready(o); return { ok: !blocked.length, say: blocked.join(' ') || 'The app now runs on the database.' }; },
      ready: () => ({ ready: false, blocked: [] }),
    } as never,
    newTask: async (t) => { const made = { id: 'tsk_tables', status: 'running', ...t } as TaskRecord; tasks.set(made.id, made); return made; },
  } satisfies Partial<JoinDeps> as JoinDeps);
  const answer = await part.join();
  return { answer, faults, task: tasks.get('tsk_tables')! };
}
const short = (list: Problem[] | undefined): string[] => (list ?? []).map((p) => `${p.check} | ${p.symbol ?? '-'} | ${p.message}`);

it('names every proof that ran and failed, and none that nobody could run', async () => {
  const { answer } = await joinWith({ proofs: { contract_pg: 'fail', calls_pg: 'did-not-run', same_answers: 'fail', restart_killed: 'fail' }, journeys: 'fail' });
  expect(answer.ok).toBe(false);
  expect(short(answer.problems)).toEqual([
    'join:contract_pg | - | 1 of 3 failed, first "contract_pg keeps the order"',
    'join:journeys_pg | J-1 | borrow a tool on SCR-002: the button stays grey',
    'join:same_answers | listTools | listTools answers differently on the database, at value.0.',
    'join:restart_killed | - | The rows of Tool are not the same after killed.',
  ]);
  expect(answer.problems![2]).toMatchObject({ expected: '"saw"', got: '"drill"' });
  expect((await joinWith({ proofs: { calls_pg: 'did-not-run' } })).answer.problems).toBeUndefined();
});

it('a failed gate on the tables is repaired the same way, and leaves no task or fault behind', async () => {
  const { answer, faults, task } = await joinWith({ gate: 'fail' });
  expect(short(answer.problems)).toEqual(['join:tables | T-9 | T-9 on SCR-002: the list is empty on the pg store']);
  expect([task.status, task.holds_lease, faults[0]!.status]).toEqual(['failed', false, 'dropped']); // its folders are free for the repair
  const unrun = await joinWith({ gate: 'did-not-run' });
  expect([unrun.answer.problems, unrun.task.status]).toEqual([undefined, 'failed']);
});

it('a journey that fails without the database too does not keep the app off it, and is said', async () => {
  const proofs = { data_moved: 'pass' as const };
  const same = await joinWith({ proofs, journeys: 'fail', without: 'fail' });
  expect(same.answer.problems).toBeUndefined();
  expect(same.answer.say).not.toContain('Failed: the journeys');
  expect(same.answer.say).toContain('“Borrow” fails in the app itself, with the database as without it.');
  const onlyThere = await joinWith({ proofs, journeys: 'fail', without: 'pass' });
  expect(short(onlyThere.answer.problems)).toEqual(['join:journeys_pg | J-1 | borrow a tool on SCR-002: the button stays grey']);
  expect(onlyThere.answer.say).toContain('Failed: the journeys on the database');
});
