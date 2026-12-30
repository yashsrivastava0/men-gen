/**
 * Phase 7 from end to end on the reference app, with real processes and no model (design 3.9): tables from the model, the
 * preview's data moved into the database, the same answers from both stores, a hard stop, and the switch.
 */
import { cp, mkdir, mkdtemp, readdir, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { createBackend, type Backend, type ReplayCall } from '../../src/backend/index.ts';
import type { AppModel, BuildRecord, Processes, RunningProcess } from '../../src/contracts/index.ts';
import { buildPaths } from '../../src/core/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { createProcesses } from '../../src/workspace/index.ts';
import { assemble, loadReferenceModel } from '../fixtures/reference-app/assemble.ts';

let root = '';
let app = '';
let model: AppModel;
let processes: Processes;
let backend: Backend;
const build = { store: 'memory' } as BuildRecord;
const at = (name: string): string => join(root, 'data', name);

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'mde-join-')));
  const paths = buildPaths(root, 'app');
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
const rows = async (url: string, thing: string): Promise<{ id: string; state?: string }[]> => (await (await fetch(`${url}/__test/data?thing=${thing}`)).json()) as never;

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
  const borrow: ReplayCall = { call: 'borrowTool', user, values: { tool_id: free[1] ?? free[0], days: 3, note: null, send_key: 'key-2' } };
  const calls: ReplayCall[] = [
    { call: 'getMe', user, values: {} }, list,
    { call: 'borrowTool', user, values: { tool_id: free[0], days: 5, note: 'other words', send_key: 'key-1' } }, // stored in the preview: the first answer comes back
    borrow, borrow, list, { call: 'getTool', user, values: { tool_id: 'nowhere' } }, { call: 'borrowTool', user, values: { days: 'three' } },
    { call: 'giveBack', user, values: { tool_id: free[0] } }, { call: 'giveBack', user, values: { tool_id: free[0] } }, { call: 'signIn', user: null, values: { name: 'Somebody New' } }, { ...list, user: null }, list,
  ];
  const same = await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls });
  expect(same.first).toBe(null);
  expect(same).toMatchObject({ verdict: 'pass', compared: calls.length });

  const before = await post(pg.url, '/__test/as', { ...list });
  process.kill(-pg.process.pid, 'SIGKILL');
  await pg.process.exited;
  pg = await serve('pg', 'moved');
  expect((await post(pg.url, '/__test/as', { ...list })).value).toEqual(before.value);

  await post(pg.url, '/__test/as', { user, call: 'borrowTool', values: { tool_id: free[0], days: 1, send_key: 'only-here' } });
  const differs = await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls: [list] });
  expect(differs).toMatchObject({ verdict: 'fail', first: { index: 0, call: 'listTools' } }); // the comparison can also say no
  await memory.process.stop();
  await pg.process.stop();
}, 120_000);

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
