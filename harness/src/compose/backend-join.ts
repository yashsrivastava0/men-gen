/**
 * The conductor asks the backend for `plan`, `ready` and `join`; src/backend gives the single steps. This file runs them in
 * order and collects the proofs (design 3.9). A proof nobody could run stays "did not run", and then the store is not switched.
 */
import { cp, mkdtemp, rename, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  AppModel, AppModelStore, BuildPaths, GateVerdict, Problem, RunningApp, StateStore, TaskRecord, TestRun, Verdict, Workspace,
} from '../contracts/index.ts';
import { exists, HarnessError, messageOf, newId, placeholderScreens, sha256File } from '../core/index.ts';
import { callsFromLog, type createBackend, type JoinEvidence, type MigrateResult, type Proof, type ProofResult, type ReplayCall } from '../backend/index.ts';
import type { BackendPart } from '../conductor/deps.ts';
import { noWalk, untriable } from '../conductor/effects/verify.ts';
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
type Answer = { ok: boolean; say: string; problems?: Problem[]; not_run?: { journey: string; why: string }[] };

/** What a proof that ran and failed found: the conductor opens a fault for each and has it repaired. */
const found = (proof: string, message: string, more: Partial<Problem> = {}): Problem => ({ check: `join:${proof}`, file: null, line: null, symbol: null, message, book_lines: [], ...more });

/** One for each failed test; a failed run that names none is one. */
function failedTests(proof: string, run: TestRun): Problem[] {
  if (run.verdict !== 'fail') return [];
  const each = run.results.filter((r) => r.verdict === 'fail').map((r) => found(proof, `${r.title}${r.screen ? ` on ${r.screen}` : ''}: ${r.message ?? 'failed'}`,
    { symbol: r.id, ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}) }));
  return each.length ? each : [found(proof, run.console.slice(-10).join(' | ') || 'The tests failed and named none.')];
}

/**
 * A journey that fails in the same way on the memory store is a fault of the app, named since phase 5. It is no reason to
 * keep the app off the database, and the repair of the join could not help it. It never counts as passed: it is left out
 * of the proof, and said.
 */
function withoutSame(memory: TestRun, pg: TestRun): { run: TestRun; same: TestRun['results'] } {
  const same = pg.results.filter((r) => r.verdict === 'fail' && memory.results.some((m) => m.verdict === 'fail' && m.id === r.id && m.title === r.title && m.message === r.message));
  if (!same.length) return { run: pg, same };
  const results = pg.results.filter((r) => !same.includes(r));
  const has = (verdict: Verdict): boolean => results.some((r) => r.verdict === verdict);
  return { run: { ...pg, results, verdict: has('fail') ? 'fail' : has('pass') ? 'pass' : 'did-not-run' }, same };
}

export function backendPart(d: JoinDeps): BackendPart {
  const { paths, backend } = d;
  return {
    plan: (model) => backend.plan(model),

    /** Code makes the tables and the first migration before any backend worker starts: the gate judges their tasks on both stores (design 3.9). */
    async ready(): Promise<Answer> {
      if (!(await exists(join(paths.libraries, '@electric-sql', 'pglite')))) {
        return { ok: false, say: 'The database library is not installed. Run "pnpm install" in harness/template.' };
      }
      const model = await d.models.load(paths.live);
      // made by a process that ended before it could say so: minutes of tests for the same files again
      if (!tablesAtGate(d) && tableTasks(d).some((t) => t.status === 'done') && await tablesFit(d, model)) return { ok: true, say: 'The tables are made.' };
      const published = await publishTables(d, model);
      return 'ok' in published ? published : { ok: true, say: 'The tables are made.' };
    },

    async join(): Promise<Answer> {
      // a second move would put the old file over what was entered since
      if (d.state.build().store === 'pg') return { ok: true, say: 'The app already runs on the database.' };
      const model = await d.models.load(paths.live);
      const published = await publishTables(d, model);
      if ('ok' in published) return published;
      const { evidence, problems, excused, left, unwalked } = await gather(d, model);
      const decide = () => backend.switchStore({ to: 'pg', evidence, excused, gate: published.gate });
      const decided = backend.ready({ evidence, excused, gate: published.gate }).ready ? await takeDataAndSwitch(d, decide) : await decide();
      const answer = unwalked ? { ...decided, say: `${decided.say} Not proven on the database: ${unwalked[0]!.toLowerCase()}${unwalked.slice(1)}` } : decided;
      d.state.log({ kind: 'decision', result: answer.ok ? 'pass' : 'did-not-run', what: 'switch to the database', evidence, excused, not_run: left, say: answer.say });
      // the log is for us: the job's sentence is dropped when all went well, so the person is told in the chat
      if (answer.ok) await d.state.say({ from: 'harness', text: answer.say });
      return { ...answer, ...(!answer.ok && problems.length ? { problems } : {}), ...(left.length ? { not_run: left } : {}) };
    },
  };
}

/** The preview stands still while its data moves into its own folder's database; it starts again on whichever store is set. */
async function takeDataAndSwitch(d: JoinDeps, decide: () => Promise<Answer>): Promise<Answer> {
  await d.gate.stopPreview();
  try {
    const dataDir = previewData(d);
    const database = join(dataDir, 'pg');
    // what an earlier switch left there is kept aside, never written over
    if (await exists(database)) await rename(database, `${database}.before-${newId('pub').slice(4)}`);
    const moved = await d.backend.moveData({ appDir: d.paths.live, storeFile: join(dataDir, 'store.json'), dataDir });
    if (moved.ok) {
      const decided = await decide();
      return decided.ok ? { ...decided, say: `${decided.say} ${moved.say}` } : decided; // the person hears what stayed behind
    }
    await rm(database, { recursive: true, force: true });
    return { ok: false, say: `The app stays on the saved file. ${moved.say}` };
  } finally {
    await d.gate.startPreview();
  }
}
/** Where the running preview keeps what the user typed: one folder for each app version (design 3.7). */
const previewData = (d: JoinDeps): string => join(d.paths.data, d.state.build().app_version);

function blocked(plan: MigrateResult): Answer | null {
  if (plan.status === 'refused') return { ok: false, say: `The tables cannot be made: ${plan.refused.join(' ')}` };
  if (plan.status === 'needs-yes') return { ok: false, say: `This needs your yes first: ${plan.asks.join(' ')}` };
  return null;
}

const TABLES = 'backend-tables';
const tableTasks = (d: JoinDeps): TaskRecord[] => d.state.tasks().filter((t) => t.brief.key === TABLES);
/** Handed in by a process that ended meanwhile: the gate has it in its queue again. */
const tablesAtGate = (d: JoinDeps): TaskRecord | undefined => tableTasks(d).find((t) => t.status === 'publishing');

/** True when the tables in live are those of this model: made once more aside, no file differs. */
async function tablesFit(d: JoinDeps, model: AppModel): Promise<boolean> {
  const aside = await mkdtemp(join(tmpdir(), 'mobigen-tables-'));
  try {
    const live = join(d.paths.live, 'backend');
    if (await exists(live)) await cp(live, join(aside, 'backend'), { recursive: true });
    const plan = await d.backend.migrate(model, aside);
    if (blocked(plan)) return false;
    const same = await Promise.all(plan.files.map(async (path) => (await exists(join(d.paths.live, path))) && (await sha256File(join(aside, path))) === (await sha256File(join(d.paths.live, path)))));
    return same.every(Boolean);
  } finally {
    await rm(aside, { recursive: true, force: true });
  }
}

/** The schema and the migration reach live like every other file: in a copy, through the gate. */
async function publishTables(d: JoinDeps, model: AppModel): Promise<Answer | { gate: GateVerdict }> {
  const waiting = tablesAtGate(d);
  if (waiting) return handIn(d, waiting.id);
  const task = await d.newTask({
    kind: 'backend', role: 'backend', title: 'Tables for the database', status: 'running', step: 'writing the tables', area: 'tables',
    lease: ['backend/generated/', 'backend/migrations/'], brief: { by_code: true, key: TABLES },
  });
  const copy = await d.workspace.makeCopy(task);
  const plan = await d.backend.migrate(model, copy);
  const stop = blocked(plan);
  if (stop) {
    await d.state.saveTask({ ...d.state.task(task.id), status: 'failed', outcome: { kind: 'failed', say: stop.say, notes: null, commit: null } });
    return stop;
  }
  const files = await Promise.all(plan.files.map(async (path) => ({ path, action: 'write' as const, sha256: await sha256File(join(copy, path)) })));
  // the gate takes only a task that holds its folders and says what its copy was made from
  await d.state.saveTask({ ...d.state.task(task.id), copy, base_commit: await d.workspace.head(copy), holds_lease: true, files, status: 'publishing', step: 'publishing' });
  return handIn(d, task.id);
}

async function handIn(d: JoinDeps, id: string): Promise<Answer | { gate: GateVerdict }> {
  const gate = await d.gate.submit(id);
  if (gate.verdict === 'pass') return { gate };
  const say = `The tables were not published. ${gate.text}`;
  // nothing tidies a task made by code: folders it kept would stop the join's repair from ever starting
  await d.state.saveTask({ ...d.state.task(id), status: 'failed', holds_lease: false, outcome: { kind: 'failed', say, notes: null, commit: null } });
  if (gate.verdict !== 'fail') return { ok: false, say };
  // the join's own repair takes what the gate found, so that no screen fixer starts beside it
  const seen = d.state.faults().filter((f) => gate.faults.includes(f.id));
  for (const f of seen) await d.state.saveFault({ ...f, status: 'dropped' });
  const problems = seen.map((f) => found('tables', `${f.check}${f.screen ? ` on ${f.screen}` : ''}: ${f.message}`, { symbol: f.symbol }));
  return { ok: false, say, problems: problems.length ? problems : [found('tables', gate.text)] };
}

const APP_PROOFS = ['contract_memory', 'contract_pg', 'calls_pg'] as const;

async function gather(d: JoinDeps, model: AppModel): Promise<{ evidence: JoinEvidence; problems: Problem[]; excused: Proof[]; left: { journey: string; why: string }[]; unwalked: string | null }> {
  const { paths, trials, backend } = d;
  const evidence: JoinEvidence = {};
  const problems: Problem[] = [];
  const excused: Proof[] = [];
  const left = await untriable(model, join(paths.live, 'tests'), Object.keys(model.journeys), placeholderScreens(d.state.tasks(), d.state.changes()));
  const unwalked = noWalk(model, Object.keys(model.journeys), left);
  const note = (what: string, error: unknown) => d.state.log({ kind: 'trial', result: 'did-not-run', what, message: messageOf(error) });
  const prove = async (name: keyof JoinEvidence, run: () => Promise<ProofResult>): Promise<void> => {
    try {
      const made = await run();
      evidence[name] = made.verdict;
      if (made.verdict !== 'pass') d.state.log({ kind: 'trial', result: made.verdict, what: name, message: made.say });
      if (made.verdict === 'fail') problems.push(found(name, made.say));
    } catch (error) { note(name, error); }
  };
  const built = await trials.buildWeb(paths.live);
  if (!built.ok) return { evidence, problems, excused, left, unwalked };
  for (const proof of APP_PROOFS) await prove(proof, () => backend.prove({ appDir: paths.live, proof }));
  const folder = join(paths.trial, 'join');
  await rm(folder, { recursive: true, force: true });
  const open: RunningApp[] = [];
  const serve = async (store: 'memory' | 'pg'): Promise<RunningApp> => {
    const app = await trials.serve(built.app, { mode: 'test', dataDir: join(folder, store), store });
    open.push(app);
    return app;
  };
  let calls: ReplayCall[] = [];
  let broken: string | null = null;
  try {
    const units = await trials.runUnits({ appDir: paths.live, testsDir: paths.live, folders: ['calls'] });
    evidence.calls_memory = units.verdict;
    problems.push(...failedTests('calls_memory', units));
    const memory = await serve('memory');
    const pg = await serve('pg'); // runs every migration in an empty database before it answers
    evidence.migrations = 'pass';
    const journeys = Object.keys(model.journeys).filter((id) => !left.some((x) => x.journey === id));
    const run = (app: RunningApp) => trials.runTests(app, { appDir: paths.live, testsDir: paths.live, journeys, typed: false, model });
    if (journeys.length) {
      const { run: onPg, same } = withoutSame(await run(memory), await run(pg));
      evidence.journeys_pg = onPg.verdict;
      problems.push(...failedTests('journeys_pg', onPg));
      if (same.length) {
        const names = [...new Set(same.map((r) => model.journeys[r.id.split('.')[0]!]?.name ?? r.title))].map((name) => `“${name}”`);
        broken = `${names.join(', ')} ${names.length === 1 ? 'fails' : 'fail'} in the app itself, with the database as without it.`;
        if (!onPg.results.length) excused.push('journeys_pg');
      }
    } else excused.push('journeys_pg'); // none can be walked: said as not proven, and no reason to keep the app off the database
    calls = callsFromLog(await ask<Parameters<typeof callsFromLog>[0]>(memory, 'GET', '/__test/calls'));
    const both = [memory, pg];
    await Promise.all(both.map((app) => ask(app, 'POST', '/__test/load', { base: 'typical' })));
    // no journey to take calls from (or none that called anything): the reads that need no input are compared instead
    if (!calls.length) calls = await readCalls(model, memory);
    // both clocks stand at one moment, so "now" in an answer cannot differ
    const { now } = await ask<{ now: string }>(memory, 'POST', '/__test/clock', { hold: true });
    await Promise.all(both.map((app) => ask(app, 'POST', '/__test/clock', { set: now, hold: true })));
    const same = await backend.sameAnswers({ memoryUrl: memory.url, pgUrl: pg.url, calls });
    evidence.same_answers = same.verdict;
    if (same.verdict === 'fail') problems.push(found('same_answers', same.say, same.first ? { symbol: same.first.call, expected: JSON.stringify(same.first.memory) ?? 'nothing', got: JSON.stringify(same.first.pg) ?? 'nothing' } : {}));
  } catch (error) {
    note('the join on both stores', error);
  } finally {
    for (const app of open) await app.stop().catch((error: unknown) => note('stopping a server of the join', error));
  }
  for (const how of ['clean', 'killed'] as const) {
    await prove(`restart_${how}`, () => backend.restarts({ appDir: paths.live, dataDir: join(folder, `restart-${how}`), things: Object.keys(model.things), calls, how }));
  }
  // a rehearsal of the move into a folder of its own; the real one comes only when every proof passed
  evidence.data_moved = await moveSavedData(d, join(folder, 'moved')).catch((error: unknown): Verdict => (note('moving the saved data', error), 'did-not-run'));
  if (evidence.data_moved === 'fail') problems.push(found('data_moved', 'What the user entered in the preview does not move into the database unchanged.'));
  return { evidence, problems, excused, left, unwalked: [unwalked, broken].filter(Boolean).join(' ') || null };
}

/** Every read that needs no input, asked by one demo person of each role where it takes a signed-in one. */
async function readCalls(model: AppModel, app: RunningApp): Promise<ReplayCall[]> {
  const reads = Object.entries(model.calls).filter(([, c]) => c.method === 'GET' && !Object.values(c.in).some((f) => f.required && !f.of));
  if (!reads.length) return [];
  const users = await ask<{ id: string; role: string }[]>(app, 'GET', '/__demo/users');
  const people = [...new Map(users.map((u) => [u.role, u.id])).values()];
  return reads.flatMap(([call, c]) => (c.sign_in ? people : [null]).map((user) => ({ call, user, values: {} })));
}

/** What the user entered in the preview, moved into a fresh database. The preview stands still while its file is read. */
async function moveSavedData(d: JoinDeps, dataDir: string): Promise<Verdict> {
  const storeFile = join(previewData(d), 'store.json');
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
    method, redirect: 'error', signal: AbortSignal.timeout(30_000), ...(body === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  if (!answer.ok) throw new HarnessError('not_run', `${method} ${path} answered ${answer.status}.`);
  return (await answer.json()) as T;
}
