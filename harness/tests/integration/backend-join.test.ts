/**
 * Phase 7 from end to end on the reference app, with real processes and no model (design 3.9): tables from the model, the
 * preview's data moved into the database, the same answers from both stores, a hard stop, and the switch.
 */
import { cp, mkdir, mkdtemp, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createAppModelStore } from '../../src/app-model/index.ts';
import { createBackend, type Backend, type ReplayCall } from '../../src/backend/index.ts';
import { createChecks } from '../../src/checks/index.ts';
import { backendPart, type JoinDeps } from '../../src/compose/backend-join.ts';
import { Tasks } from '../../src/conductor/tasks.ts';
import { loadConfig } from '../../src/config/index.ts';
import type { AppModel, BuildPaths, BuildRecord, Processes, RunningApp, RunningProcess, TaskRecord } from '../../src/contracts/index.ts';
import { buildPaths, sha256File, systemClock } from '../../src/core/index.ts';
import { createGate, type GateDeps } from '../../src/gate/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { roleOf } from '../../src/roles/index.ts';
import { createState } from '../../src/state/index.ts';
import { createServe } from '../../src/trial/serve.ts';
import { createRunUnits } from '../../src/trial/units.ts';
import { createProcesses, createWorkspace } from '../../src/workspace/index.ts';
import { assemble, loadReferenceModel } from '../fixtures/reference-app/assemble.ts';

let root = '';
let app = '';
let model: AppModel;
let processes: Processes;
let paths: BuildPaths;
let backend: Backend;
const build = { store: 'memory' } as BuildRecord;
const at = (name: string): string => join(root, 'data', name);

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'mde-join-')));
  paths = buildPaths(root, 'app');
  root = paths.root;
  app = paths.live;
  await mkdir(root, { recursive: true });
  model = await loadReferenceModel();
  await assemble(app, createGenerators());
  processes = createProcesses(paths, { openWhereNoBox: true });
  backend = createBackend({ processes, state: { build: () => build, saveBuild: async (change) => Object.assign(build, change), log: () => {} } });
});
afterAll(async () => {
  await processes?.killAll();
  if (root) await rm(join(root, '..'), { recursive: true, force: true });
});

interface Running { url: string; process: RunningProcess }
async function serve(store: 'memory' | 'pg', data: string): Promise<Running> {
  const process = await processes.start(`server-${store}`, [join(app, 'node_modules/.bin/tsx'), 'runtime/server/main.ts'], {
    cwd: app, env: { MDE_MODE: 'test', MDE_STORE: store, MDE_PORT: '0', MDE_DATA: at(data), MDE_LOG: join(app, `.out/${data}.jsonl`) },
  });
  const port = await new Promise<string>((found, refuse) => {
    const look = (): void => { const line = /^READY (\d+)/m.exec(process.output()); if (line) found(line[1]!); };
    process.onLine(look);
    look();
    void process.exited.then(() => refuse(new Error(`the ${store} server ended: ${process.output().slice(-2000)}`)));
  });
  return { url: `http://127.0.0.1:${port}`, process };
}
const post = async (url: string, path: string, body: object): Promise<{ ok: boolean; code: string; value: Record<string, unknown> }> =>
  (await (await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()) as never;
const rows = async (url: string, thing: string): Promise<{ id: string; state?: string; role?: string; note?: string }[]> => (await (await fetch(`${url}/__test/data?thing=${thing}`)).json()) as never;

test('plan and schema: one task for each area, the first migration, the same bytes again', async () => {
  expect(backend.plan(model).map((t) => t.lease)).toEqual([['backend/people/'], ['backend/tools/']]);
  const made = await backend.generateSchema(model, app);
  expect(made).toMatchObject({ status: 'written', migration: 'backend/migrations/0001_first.sql', refused: [], asks: [] });
  expect((await backend.migrate(model, app)).status).toBe('nothing');
  const { code, stdout } = await processes.run([join(app, 'node_modules/.bin/tsc'), '--noEmit'], { cwd: app, timeoutMs: 120_000 });
  expect(stdout).toBe('');
  expect(code).toBe(0);
});

let user = '';
let free: string[] = [];
test('what the user did in the preview is moved into the database, row by row', async () => {
  const before = await serve('memory', 'preview');
  user = (await rows(before.url, 'Person'))[0]!.id;
  free = (await rows(before.url, 'Tool')).filter((t) => t.state === 'free').map((t) => t.id);
  const borrowed = await post(before.url, '/__test/as', { user, call: 'borrowTool', values: { tool_id: free[0], days: 2, note: 'für Émile 😀', send_key: 'key-1' } });
  expect(borrowed).toMatchObject({ ok: true });
  await before.process.stop();
  expect(await readdir(at('preview'))).toContain('store.json');

  const report = await backend.moveData({ appDir: app, storeFile: join(at('preview'), 'store.json'), dataDir: at('moved') });
  expect(report, report.say).toMatchObject({ ok: true, different: [] });
  expect(report.counts['Tool']!.after).toBeGreaterThan(0);
  expect(report.counts['_once']).toEqual({ before: 1, after: 1 });
  const again = await backend.moveData({ appDir: app, storeFile: join(at('preview'), 'store.json'), dataDir: at('moved') });
  expect(again.ok).toBe(false); // never over data that is there
}, 120_000);

test('both stores give the same answers, a repeated key too, and the database keeps them after a hard stop', async () => {
  await cp(at('preview'), at('memory'), { recursive: true });
  const memory = await serve('memory', 'memory');
  let pg = await serve('pg', 'moved');
  const list: ReplayCall = { call: 'listTools', user, values: {} };
  const keeper = (await rows(memory.url, 'Person')).find((p) => p.role === 'Keeper')!.id; // only a keeper gives back
  const borrow: ReplayCall = { call: 'borrowTool', user, values: { tool_id: free[1] ?? free[0], days: 3, note: null, send_key: 'key-2' } };
  const calls: ReplayCall[] = [
    { call: 'getMe', user, values: {} }, list,
    { call: 'borrowTool', user, values: { tool_id: free[0], days: 5, note: 'other words', send_key: 'key-1' } }, // stored in the preview: the first answer comes back
    borrow, borrow, list, { call: 'getTool', user, values: { tool_id: 'nowhere' } }, { call: 'borrowTool', user, values: { days: 'three' } },
    { call: 'giveBack', user, values: { tool_id: free[0] } }, // refused: not a keeper
    { call: 'giveBack', user: keeper, values: { tool_id: free[0] } }, { call: 'giveBack', user: keeper, values: { tool_id: free[0] } }, { call: 'signIn', user: null, values: { name: 'Somebody New' } }, { ...list, user: null }, list,
  ];
  const same = await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls });
  expect(same.first).toBe(null);
  expect(same).toMatchObject({ verdict: 'pass', compared: calls.length });

  const before = await post(pg.url, '/__test/as', { ...list });
  process.kill(-pg.process.pid, 'SIGKILL');
  await pg.process.exited;
  pg = await serve('pg', 'moved');
  expect((await post(pg.url, '/__test/as', { ...list })).value).toEqual(before.value);

  const changed = await post(pg.url, '/__test/as', { user, call: 'borrowTool', values: { tool_id: free[0], days: 1, send_key: 'only-here' } });
  expect(changed).toMatchObject({ ok: true }); // or the two stores would still be the same
  const differs = await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls: [list] });
  expect(differs).toMatchObject({ verdict: 'fail', first: { index: 0, call: 'listTools' } }); // the comparison can also say no
  await memory.process.stop();
  await pg.process.stop();
}, 120_000);

test('the four proofs that run in the app: the store rules on both stores, the call tests on the database, a hard stop', async () => {
  for (const proof of ['contract_memory', 'contract_pg', 'calls_pg'] as const) {
    const made = await backend.prove({ appDir: app, proof });
    expect(made, `${proof}: ${made.say}`).toMatchObject({ verdict: 'pass' });
    console.log(`${proof}: ${made.tests} tests passed`);
  }
  const calls: ReplayCall[] = [{ call: 'borrowTool', user, values: { tool_id: free[1] ?? free[0], days: 2, note: null, send_key: 'key-3' } }];
  for (const how of ['clean', 'killed'] as const) {
    const made = await backend.restarts({ appDir: app, dataDir: at(`restart-${how}`), things: Object.keys(model.things), calls, how });
    expect(made, `${how}: ${made.say}`).toMatchObject({ verdict: 'pass' });
    console.log(`restart ${how}: ${made.say}`);
  }
}, 600_000);

test('the switch needs every proof and the gate, and going back needs a yes', async () => {
  const gate = { verdict: 'pass' as const, text: '', faults: [], commit: 'c' };
  const proofs = ['migrations', 'contract_memory', 'contract_pg', 'calls_memory', 'calls_pg', 'same_answers', 'journeys_pg', 'data_moved', 'restart_clean', 'restart_killed'];
  const evidence = Object.fromEntries(proofs.map((p) => [p, 'pass' as const]));
  expect((await backend.switchStore({ to: 'pg', evidence: { ...evidence, journeys_pg: 'did-not-run' }, gate })).ok).toBe(false);
  expect((await backend.switchStore({ to: 'pg', evidence, gate: { ...gate, verdict: 'did-not-run' } })).ok).toBe(false);
  expect(build.store).toBe('memory');
  expect((await backend.switchStore({ to: 'pg', evidence, gate })).ok).toBe(true);
  expect(build.store).toBe('pg');
  expect((await backend.switchStore({ to: 'memory', yes: false })).ok).toBe(false);
  expect(build.store).toBe('pg');
});

/** The harness's own join (src/compose). Stand-ins: the browser build, the journeys (made calls instead) and the gate. */
test('the whole join: every proof is run, the user\'s data goes along and the preview runs on the database', async () => {
  const record = { store: 'memory', app_version: 'v1' } as BuildRecord;
  const state = { build: () => record, saveBuild: async (c: Partial<BuildRecord>) => Object.assign(record, c), log: (l: object) => void logged.push(l), saveFault: async () => {}, emit: () => {}, say: async () => {} };
  const logged: object[] = [];
  const trialDeps = { paths, processes, state, clock: systemClock, config: { settings: { tests: { reruns: 0 } } } } as never;
  const built = { dir: app, webDir: join(app, '.out/web'), key: 'k' };
  const serve = createServe(trialDeps);
  const journeys = async (running: RunningApp) => {
    const made = await post(running.url, '/__test/as', { user, call: 'borrowTool', values: { tool_id: free[1], days: 1, note: null, send_key: 'journey' } });
    return { verdict: made.ok ? 'pass' : 'fail' };
  };
  let preview: RunningApp | null = null;
  const gate: JoinDeps['gate'] = {
    submit: async () => ({ verdict: 'pass', text: '', faults: [], commit: 'c' }),
    stopPreview: async () => { await preview?.stop(); preview = null; },
    startPreview: async () => (preview ??= await serve(built, { mode: 'preview', dataDir: join(paths.data, 'v1'), store: record.store })),
  };
  const tasks = new Map<string, TaskRecord>();
  const join_ = backendPart({
    paths, gate,
    state: { ...state, tasks: () => [...tasks.values()], task: (id: string) => tasks.get(id)!, saveTask: async (t: TaskRecord) => void tasks.set(t.id, t), changes: () => [] } as never,
    workspace: { makeCopy: async () => app, head: async () => 'c' } as never,
    models: { load: async () => model } as never,
    trials: { buildWeb: async () => ({ ok: true, app: built }), serve, runUnits: createRunUnits(trialDeps), runTests: journeys } as never,
    backend: createBackend({ processes, state }),
    newTask: async (part) => { const task = { id: 'tsk_tables', ...part } as TaskRecord; tasks.set(task.id, task); return task; },
  });

  const { url } = await gate.startPreview();
  const typed = await post(url, '/__test/as', { user, call: 'borrowTool', values: { tool_id: free[0], days: 4, note: 'typed before the switch', send_key: 'mine' } });
  expect(typed).toMatchObject({ ok: true });

  // the journey's spec file, which the runner above stands in for: a journey without one is not run
  await mkdir(join(app, 'tests/journeys/FLW-001'), { recursive: true });
  await writeFile(join(app, 'tests/journeys/FLW-001/journey.spec.ts'), '');
  const answer = await join_.join();
  expect(answer, JSON.stringify(logged.slice(-6))).toMatchObject({ ok: true });
  expect(logged).toContainEqual(expect.objectContaining({ what: 'switch to the database', excused: [], not_run: [] }));
  expect(record.store).toBe('pg');
  const after = await rows((await gate.startPreview()).url, 'Tool');
  expect(after.find((t) => t.id === free[0])).toMatchObject({ state: 'lent', note: 'typed before the switch' });
  expect(await readdir(join(paths.data, 'v1'))).toEqual(expect.arrayContaining(['pg', 'store.json']));
  expect(await join_.join()).toMatchObject({ ok: true }); // a second time moves nothing
  await gate.stopPreview();
}, 600_000);

/** It lists the tools, so a backend task of their area is tried on it. */
const SCREEN = 'SCR-001';

/** The backend step in the conductor's order, with the real gate, workspace, checks and app server. Stand-ins: the browser parts. */
test('the backend step through the real gate: the database has its tables before a backend task is judged', async () => {
  const folder = await realpath(await mkdtemp(join(tmpdir(), 'mde-step-')));
  const own = buildPaths(folder, 'app');
  const generators = createGenerators();
  const models = createAppModelStore();
  await assemble(own.live, generators);
  await models.save(own.live, model);
  // as the frontend step leaves it: without a spec file the journey cannot be walked and the app may not switch
  await mkdir(join(own.live, 'tests/journeys/FLW-001'), { recursive: true });
  await writeFile(join(own.live, 'tests/journeys/FLW-001/journey.spec.ts'), '');
  const own_processes = createProcesses(own, { openWhereNoBox: true });
  const git = async (...args: string[]): Promise<void> => {
    const done = await own_processes.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: own.live, timeoutMs: 60_000 });
    expect(done.code, done.stderr).toBe(0);
  };
  await git('init', '-q', '-b', 'main');
  await git('add', '-A', '--', '.', ':(exclude)node_modules');
  await git('commit', '-qm', 'the app as the frontend step left it');

  const state = await createState(own, systemClock);
  await state.saveBuild({
    id: 'bld_01JGH0000000000000000000AA', app: 'app', name: 'app', phase: '7', status: 'running', app_version: 'v1', store: 'memory', shared_revision: 0,
  } as BuildRecord);
  const config = await loadConfig();
  config.settings.preview.port = 0;
  config.settings.gate.batch_wait_s = 0.05;
  const trialDeps = { paths: own, processes: own_processes, state, clock: systemClock, config } as never;
  const served = new Set<string>(); // the store each server that was tested says it runs on
  const trials = {
    buildWeb: async (dir: string) => {
      await mkdir(join(dir, '.out/web'), { recursive: true });
      await writeFile(join(dir, '.out/web/index.html'), 'web');
      return { ok: true, app: { dir, webDir: join(dir, '.out/web'), key: 'k' } };
    },
    serve: createServe(trialDeps),
    startTest: async () => [],
    runUnits: createRunUnits(trialDeps),
    runTests: async (running: RunningApp) => { // one call that reads and writes the store, in place of the browser
      served.add(((await (await fetch(`${running.url}/_health`)).json()) as { store: string }).store);
      const person = (await rows(running.url, 'Person'))[0]!.id;
      const tool = (await rows(running.url, 'Tool')).find((t) => t.state === 'free')!.id;
      const made = await post(running.url, '/__test/as', { user: person, call: 'borrowTool', values: { tool_id: tool, days: 1, note: null, send_key: `journey-${tool}` } });
      const verdict = made.ok ? 'pass' : 'fail';
      return { verdict, results: [{ id: 'TC-01', title: 'borrows a tool', screen: SCREEN, verdict, unsteady: false, ms: 1, message: made.code, book_lines: [], guards: [] }], console: [] };
    },
  } as unknown as GateDeps['trials'];
  const workspace = createWorkspace(own, state, own_processes);
  const checks = createChecks({ paths: own, config, clock: systemClock, processes: own_processes, state, generators, models });
  const gate = createGate({ paths: own, config, clock: systemClock, state, workspace, processes: own_processes, models, generators, checks, trials });
  const tasks = new Tasks(state, systemClock, roleOf);
  // the frontend step has finished this screen: with none the gate has nothing to try on the two stores
  await tasks.fromPartial({ kind: 'screen', role: 'screen', phase: '4', title: 'Building the list of tools', screen: SCREEN, screens: [SCREEN], status: 'done' });
  const part = backendPart({
    paths: own, state, workspace, models, trials: trials as never, gate,
    backend: createBackend({ processes: own_processes, state }), newTask: (p) => tasks.fromPartial(p),
  });
  try {
    await gate.startPreview();
    served.clear();
    const ready = await part.ready();
    expect(ready, ready.say).toMatchObject({ ok: true });
    expect([...served].sort()).toEqual(['memory', 'pg']); // the tables are judged on both stores

    const planned = await part.plan(model);
    const made = (area: string, key: string): Promise<TaskRecord> => {
      const of = planned.find((t) => t.area === area)!;
      return tasks.fromPartial({ ...of, brief: { ...of.brief, key } });
    };
    // two workers with nothing to add finish together: the gate takes one after the other
    const nothing = [await made('people', 'backend:people'), await made('tools', 'backend:tools')];
    for (const t of nothing) await state.saveTask({ ...t, status: 'publishing', step: 'publishing' });
    served.clear();
    for (const v of await Promise.all(nothing.map((t) => gate.submit(t.id)))) expect(v.verdict, v.text).toBe('pass');
    expect([...served]).toEqual(['pg']); // the database half ran; in memory nothing this screen depends on has changed since it passed

    // one that wrote an index, as its worker leaves it, waiting for the gate
    const task = await made('tools', 'backend:tools-index');
    const copy = await workspace.makeCopy(task);
    expect(await readdir(join(copy, 'backend/migrations'))).toContain('0001_first.sql'); // so a worker can try its calls on the database
    const file = 'backend/tools/indexes.json';
    await mkdir(join(copy, 'backend/tools'), { recursive: true });
    await writeFile(join(copy, file), JSON.stringify([{ thing: 'Tool', fields: ['state'], why: 'listTools filters by state' }]));
    await state.saveTask({
      ...task, copy, base_commit: await workspace.head(copy), holds_lease: true, status: 'publishing', step: 'publishing',
      files: [{ path: file, action: 'write', sha256: await sha256File(join(copy, file)) }],
    });
    served.clear();
    const verdict = await gate.submit(task.id);
    expect(verdict.verdict, verdict.text).toBe('pass');
    expect([...served]).toEqual(['pg']); // and again on the new index

    // and the step ends: the index becomes the second migration, every proof runs, the app moves to the database
    const joined = await part.join();
    expect(joined, joined.say).toMatchObject({ ok: true });
    expect(state.build().store).toBe('pg');
    expect((await readdir(join(own.live, 'backend/migrations'))).sort()).toEqual(['0001_first.sql', '0002_model_1.sql', 'shape.json']);
    expect(state.tasks().map((t) => t.status)).toEqual(Array(6).fill('done'));
  } finally {
    await gate.stopPreview();
    await own_processes.killAll();
    await state.flush();
    await rm(folder, { recursive: true, force: true });
  }
}, 600_000);
