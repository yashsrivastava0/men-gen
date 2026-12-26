/**
 * The conductor asks the backend for `plan`, `ready` and `join`; src/backend gives the single steps. This file runs them in
 * order and collects the proofs (design 3.9). A proof nobody could run stays "did not run", and then the store is not switched.
 */
import { cp, rm } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';
import type {
  AppModel, AppModelStore, BuildPaths, GateVerdict, RunningApp, StateStore, TaskRecord, Verdict, Workspace,
} from '../contracts/index.ts';
import { exists, HarnessError, messageOf, sha256File } from '../core/index.ts';
import { callsFromLog, type createBackend, type JoinEvidence, type MigrateResult } from '../backend/index.ts';
import type { BackendPart } from '../conductor/deps.ts';
import type { createTrials } from '../trial/index.ts';

export interface JoinDeps {
  paths: BuildPaths;
  state: StateStore;
  workspace: Workspace;
  models: AppModelStore;
  trials: ReturnType<typeof createTrials>;
  gate: { submit(task: string): Promise<GateVerdict>; stopPreview(): Promise<void>; startPreview(): Promise<{ url: string }> };
  backend: ReturnType<typeof createBackend>;
  newTask(part: Partial<TaskRecord>): Promise<TaskRecord>;
}
type Answer = { ok: boolean; say: string };

export function backendPart(d: JoinDeps): BackendPart {
  const { paths, backend } = d;
  return {
    plan: (model) => backend.plan(model),

    async ready(): Promise<Answer> {
      if (!(await exists(join(paths.libraries, '@electric-sql', 'pglite')))) {
        return { ok: false, say: 'The database library is not installed. Run "pnpm install" in harness/template.' };
      }
      const scratch = join(paths.trial, 'backend-plan');
      await rm(scratch, { recursive: true, force: true });
      try {
        if (await exists(join(paths.live, 'backend'))) await cp(join(paths.live, 'backend'), join(scratch, 'backend'), { recursive: true });
        const plan = await backend.migrate(await d.models.load(paths.live), scratch);
        return blocked(plan) ?? { ok: true, say: 'The tables can be made from this app.' };
      } finally {
        await rm(scratch, { recursive: true, force: true });
      }
    },

    async join(): Promise<Answer> {
      const model = await d.models.load(paths.live);
      const published = await publishTables(d, model);
      if ('ok' in published) return published;
      const evidence = await gather(d, model);
      const answer = await backend.switchStore({ to: 'pg', evidence, gate: published.gate });
      d.state.log({ kind: 'decision', result: answer.ok ? 'pass' : 'did-not-run', what: 'switch to the database', evidence, say: answer.say });
      if (answer.ok) await d.gate.startPreview();
      return answer;
    },
  };
}

function blocked(plan: MigrateResult): Answer | null {
  if (plan.status === 'refused') return { ok: false, say: `The tables cannot be made: ${plan.refused.join(' ')}` };
  if (plan.status === 'needs-yes') return { ok: false, say: `This needs your yes first: ${plan.asks.join(' ')}` };
  return null;
}

/** The schema and the migration reach live like every other file: in a copy, through the gate. */
async function publishTables(d: JoinDeps, model: AppModel): Promise<Answer | { gate: GateVerdict }> {
  const task = await d.newTask({
    kind: 'backend', role: 'backend', title: 'Tables for the database', status: 'running', step: 'writing the tables', area: 'tables',
    lease: ['backend/generated/', 'backend/migrations/'], brief: { by_code: true, key: 'backend-tables' },
  });
  const copy = await d.workspace.makeCopy(task);
  const plan = await d.backend.migrate(model, copy);
  const stop = blocked(plan);
  if (stop) {
    await d.state.saveTask({ ...d.state.task(task.id), status: 'failed', outcome: { kind: 'failed', say: stop.say, notes: null, commit: null } });
    return stop;
  }
  const files = await Promise.all(plan.files.map(async (path) => ({ path, action: 'write' as const, sha256: await sha256File(join(copy, path)) })));
  await d.state.saveTask({ ...d.state.task(task.id), copy, files, status: 'publishing', step: 'publishing' });
  const gate = await d.gate.submit(task.id);
  return gate.verdict === 'pass' ? { gate } : { ok: false, say: `The tables were not published. ${gate.text}` };
}

async function gather(d: JoinDeps, model: AppModel): Promise<JoinEvidence> {
  const { paths, trials, backend } = d;
  const evidence: JoinEvidence = {};
  const note = (what: string, error: unknown) => d.state.log({ kind: 'trial', result: 'did-not-run', what, message: messageOf(error) });
  const built = await trials.buildWeb(paths.live);
  if (!built.ok) return evidence;
  const folder = join(paths.trial, 'join');
  await rm(folder, { recursive: true, force: true });
  const open: RunningApp[] = [];
  const serve = async (store: 'memory' | 'pg', name: string = store): Promise<RunningApp> => {
    const app = await trials.serve(built.app, { mode: 'test', dataDir: join(folder, name), store });
    open.push(app);
    return app;
  };
  try {
    evidence.calls_memory = (await trials.runUnits({ appDir: paths.live, testsDir: paths.live, folders: ['calls'] })).verdict;
    const memory = await serve('memory');
    const pg = await serve('pg'); // runs every migration in an empty database before it answers
    evidence.migrations = 'pass';
    const journeys = Object.keys(model.journeys);
    const run = (app: RunningApp) => trials.runTests(app, { appDir: paths.live, testsDir: paths.live, journeys, typed: false, model });
    if (journeys.length) {
      await run(memory);
      evidence.journeys_pg = (await run(pg)).verdict;
    }
    const log = await ask<{ calls?: Parameters<typeof callsFromLog>[0] }>(memory, 'GET', '/__test/calls');
    await Promise.all([memory, pg].map((app) => ask(app, 'POST', '/__test/load', { base: 'typical' })));
    evidence.same_answers = (await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls: callsFromLog(log.calls ?? []) })).verdict;
    evidence.restart_clean = await sameAfterRestart(pg, () => serve('pg'));
  } catch (error) {
    note('the join on both stores', error);
  } finally {
    for (const app of open) await app.stop().catch((error: unknown) => note('stopping a server of the join', error));
  }
  evidence.data_moved = await moveSavedData(d, join(folder, 'moved')).catch((error: unknown): Verdict => (note('moving the saved data', error), 'did-not-run'));
  // contract_memory, contract_pg, calls_pg and restart_killed have no runner in src/trial: they stay "did not run"
  return evidence;
}

/** Stops the server in the normal way, starts it on the same folder and reads everything again. */
async function sameAfterRestart(app: RunningApp, again: () => Promise<RunningApp>): Promise<Verdict> {
  const before = await ask(app, 'GET', '/__test/data');
  await app.stop();
  return isDeepStrictEqual(before, await ask(await again(), 'GET', '/__test/data')) ? 'pass' : 'fail';
}

/** What the user entered in the preview, moved into a fresh database. The preview stands still while its file is read. */
async function moveSavedData(d: JoinDeps, dataDir: string): Promise<Verdict> {
  const storeFile = join(d.paths.data, 'store.json');
  if (!(await exists(storeFile))) return 'did-not-run';
  await d.gate.stopPreview();
  try {
    return (await d.backend.moveData({ appDir: d.paths.live, storeFile, dataDir })).ok ? 'pass' : 'fail';
  } finally {
    await d.gate.startPreview();
  }
}

async function ask<T>(app: RunningApp, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const answer = await fetch(`${app.url}${path}`, {
    method, signal: AbortSignal.timeout(30_000), ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!answer.ok) throw new HarnessError('not_run', `${method} ${path} answered ${answer.status}.`);
  return (await answer.json()) as T;
}
