/** A small honest world for the gate: the real workspace on real git folders, state in memory, a pretend app whose files say how it behaves. */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import type { AppModel, FaultRecord, GateVerdict, Problem, PublicationRecord, SharedNote, TaskRecord, TestRun, VerificationRecord } from '../../../src/contracts/index.ts';
import { buildPaths, contains, exists, listFiles, newId, sha256, systemClock } from '../../../src/core/index.ts';
import { createProcesses, createWorkspace } from '../../../src/workspace/index.ts';
import { createGate, type CrashPoint, type GateDeps } from '../../../src/gate/index.ts';

const run = promisify(execFile);
export const git = async (dir: string, ...args: string[]): Promise<string> =>
  (await run('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir })).stdout.trim();

export const SCREENS = ['SCR-1', 'SCR-2', 'SCR-3', 'SCR-4', 'SCR-5'];
const model = {
  roles: {},
  screens: Object.fromEntries(SCREENS.map((id) => [id, { id, main: id === 'SCR-1', actions: {}, opened_from: [] }])), removed: [], calls: {},
} as unknown as AppModel;
const bad = (check: string, message: string, more: Partial<Problem> = {}): Problem => ({ check, file: null, line: null, symbol: null, message, ...more });

/** Words inside the pretend app's files: NOBUILD, HALF (two of them do not build), TYPEBAD, TESTBAD, FLAKY, MONEY, SKIP, shell, empty. */
export async function world() {
  const root = await mkdtemp(join(tmpdir(), 'gate-'));
  const paths = buildPaths(root, 'app', join(root, 'harness'));
  await mkdir(paths.libraries, { recursive: true });
  for (const s of SCREENS) await put(paths.live, `frontend/screens/${s}/Screen.tsx`, 'empty');
  await put(paths.live, 'shared/generated/tables.ts', 'export const shapeVersion = 1;');
  await put(paths.live, '.gitignore', 'node_modules\n.out\n');
  await git(paths.live, 'init', '-q', '-b', 'main');
  await git(paths.live, 'add', '-A');
  await git(paths.live, 'commit', '-qm', 'start');

  const mem = {
    build: { phase: '4', app_version: 'v0', shared_revision: 0, store: 'memory', status: 'running' } as Record<string, unknown>,
    tasks: [] as TaskRecord[], pubs: [] as PublicationRecord[], faults: [] as FaultRecord[], notes: [] as SharedNote[], seen: [] as VerificationRecord[],
  };
  const calls = { moves: 0, builds: 0, tests: 0, unitApps: [] as string[], asked: [] as { screens: string[]; journeys?: string[] }[] };
  const control = { crashAt: null as CrashPoint | null, previewFails: false };
  let crashed: (() => void) | null = null;
  const state = {
    paths, build: () => mem.build, saveBuild: async (c: object) => Object.assign(mem.build, c), tasks: () => mem.tasks,
    task: (id: string) => mem.tasks.find((t) => t.id === id)!, saveTask: async (t: TaskRecord) => { Object.assign(mem.tasks.find((x) => x.id === t.id)!, t); }, requests: () => [],
    faults: () => mem.faults, saveFault: async (f: FaultRecord) => { mem.faults = [...mem.faults.filter((x) => x.id !== f.id), f]; },
    publications: () => mem.pubs, addPublication: async (p: PublicationRecord) => { mem.pubs.push(p); },
    revisions: () => mem.notes, addRevision: async (n: SharedNote) => { mem.notes.push(n); },
    verifications: () => mem.seen, addVerifications: async (v: VerificationRecord[]) => { mem.seen.push(...v); },
    say: async () => ({}), log: () => {}, emit: () => {},
    leases: {
      covers: (lease: string[], path: string) => lease.some((l) => contains(l, path)), release: async () => {},
      overlaps: (a: string[], b: string[]) => a.some((x) => b.some((y) => contains(x, y) || contains(y, x))),
    },
  } as unknown as GateDeps['state'];

  const processes = createProcesses(paths);
  const real = createWorkspace(paths, state, processes);
  const workspace: GateDeps['workspace'] = { ...real, moveLive: async (from, commit) => { calls.moves += 1; await real.moveLive(from, commit); } };

  const sources = async (dir: string) => {
    const files = (await listFiles(dir)).filter((f) => f.endsWith('.tsx'));
    return Promise.all(files.map(async (f) => ({ f, text: await readFile(join(dir, f), 'utf8') })));
  };
  const trials = {
    buildWeb: async (dir: string) => {
      calls.builds += 1;
      const files = await sources(dir);
      const wrong = files.filter((x) => x.text.includes('NOBUILD'));
      if (files.filter((x) => x.text.includes('HALF')).length > 1) wrong.push(files[0]!);
      if (wrong.length) return { ok: false, problems: [bad('build', `does not build: ${wrong[0]!.f}`)] };
      await put(dir, '.out/web/index.html', 'web');
      return { ok: true, app: { dir, webDir: join(dir, '.out/web'), key: 'k' } };
    },
    serve: async (app: { dir: string }, o: { mode: string; dataDir: string }) => {
      await mkdir(o.dataDir, { recursive: true });
      return { url: app.dir, port: 1, mode: o.mode, stop: async () => {}, logs: () => [], errors: () => [] };
    },
    startTest: async (r: { mode: string }) => (r.mode === 'preview' && control.previewFails ? [bad('start', 'the page is blank')] : []),
    runTests: async (r: { url: string }, o: { screens: string[]; journeys?: string[] }): Promise<TestRun> => {
      calls.tests += 1;
      calls.asked.push(o);
      const results = await Promise.all(o.screens.map(async (s) => {
        const text = await readFile(join(r.url, `frontend/screens/${s}/Screen.tsx`), 'utf8');
        const weak = await exists(join(r.url, `tests/${s}/weak.ts`));
        const works = !/TESTBAD|empty|FLAKY/.test(text) && (text !== 'shell' || weak);
        return { id: `T-${s}`, title: s, screen: s, verdict: text.includes('SKIP') ? 'did-not-run' : works ? 'pass' : 'fail', unsteady: text.includes('FLAKY'), ms: 1, book_lines: [`${s}.t1`], guards: text.includes('MONEY') ? ['money'] : [] };
      }));
      for (const j of o.journeys ?? []) results.push({ id: `T-${j}`, title: j, screen: null as never, verdict: 'fail', unsteady: false, ms: 1, book_lines: [], guards: [] });
      return { verdict: results.some((x) => x.verdict === 'did-not-run') ? 'did-not-run' : 'pass', results, console: ['no browser'] } as TestRun;
    },
    /** NORULE in a shared file breaks a test; one test passes on empty handlers when WEAK is in it */
    runUnits: async (o: { appDir: string; testsDir: string }) => {
      // like Vitest: a test file outside the app it runs in is not found
      if (!o.testsDir.startsWith(o.appDir)) return { verdict: 'did-not-run', results: [{ id: 'tests', title: 'tests', screen: null, verdict: 'did-not-run', message: 'the runner found no test', unsteady: false, ms: 0, book_lines: [], guards: [] }], console: [] };
      calls.unitApps.push(o.appDir);
      const files = (await listFiles(o.appDir)).filter((f) => f.startsWith('shared/calls/') || f.startsWith('tests/calls/'));
      const text = (await Promise.all(files.map((f) => readFile(join(o.appDir, f), 'utf8')))).join(' ');
      const one = (id: string, verdict: string) => ({ id, title: id, screen: null, verdict, unsteady: false, ms: 1, book_lines: [], guards: [] });
      const results = [one('U-1', text.includes('NORULE') ? 'fail' : 'pass'), ...(text.includes('WEAK') ? [one('U-weak', 'pass')] : [])];
      return { verdict: 'pass', results: o.appDir.includes('gate-stubs') ? results.map((r) => (r.id === 'U-weak' ? r : { ...r, verdict: 'fail' })) : results, console: [] };
    },
  } as unknown as GateDeps['trials'];
  const report = (problems: Problem[]) => ({ verdict: problems.length ? 'fail' : 'pass', steps: [{ name: 'types', verdict: 'pass', problems, ms: 1 }], text: '' });
  const checks = {
    check: async (o: { appDir: string }) => report((await sources(o.appDir)).filter((x) => x.text.includes('TYPEBAD')).map((x) => bad('TS1', 'type', { file: x.f }))),
    whole: async () => report([]), lintTests: async () => [], report: () => 'report',
    faultsOf: (ps: Problem[], screen: string | null) => ps.map((p) => ({ key: `${screen}|${p.check}|${p.file}`, group: '', screen, check: p.check, file: p.file, symbol: null, code: p.check, message: p.message, expected: null, got: null, book_lines: [], sorted_as: 'app' })),
    fingerprint: async (dir: string, _m: AppModel, s: string) => sha256(s + (await readFile(join(dir, `frontend/screens/${s}/Screen.tsx`), 'utf8'))),
  } as unknown as GateDeps['checks'];

  const deps: GateDeps = {
    paths, clock: systemClock, state, workspace, trials, checks,
    config: { settings: { gate: { batch_max: 5, batch_wait_s: 0.05, max_wait_s: 300 }, tries: { per_fault: 3 }, preview: { port: 5999 } } } as unknown as GateDeps['config'],
    processes,
    models: { load: async () => model, uses: () => ({}), check: () => [], apply: () => ({ ok: true, model }), save: async () => [] } as unknown as GateDeps['models'],
    generators: { isStub: () => false, shell: () => 'shell', placeholder: () => 'empty', generate: async () => ({ files: {} }), verify: async () => ({ same: true, different: [] }), seed: async () => [] } as unknown as GateDeps['generators'],
    health: async () => ({ ok: true }),
    probe: (point) => (control.crashAt === point ? new Promise<void>(() => crashed?.()) : undefined),
  };

  async function task(screen: string | null, files: Record<string, string>, more: Partial<TaskRecord> = {}): Promise<TaskRecord> {
    const id = newId('tsk');
    const copy = join(paths.work, id);
    for (const [path, text] of Object.entries(files)) await put(copy, path, text);
    const t = {
      id, role: 'screen', title: `Work ${screen}`, phase: '4', screen, screens: [], status: 'publishing', step: 'publishing', attempt: 1,
      lease: [`frontend/screens/${screen}/`], holds_lease: true, copy, files: Object.keys(files).map((path) => ({ path, action: 'write', sha256: null })),
      model_ops: [], base_commit: await git(paths.live, 'rev-parse', 'HEAD'), tries: {}, done_failures: 0, brief: {}, outcome: null, change: null, waiting_on: null, ...more,
    } as unknown as TaskRecord;
    mem.tasks.push(t);
    return t;
  }
  return {
    paths, mem, calls, control, deps, task, gate: createGate(deps),
    screenTask: (s: string, text: string) => task(s, { [`frontend/screens/${s}/Screen.tsx`]: text }),
    live: (path: string) => readFile(join(paths.live, path), 'utf8'),
    head: () => git(paths.live, 'rev-parse', 'HEAD'),
    untilCrash: () => new Promise<void>((ok) => (crashed = ok)),
    clean: () => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }),
  };
}
export type World = Awaited<ReturnType<typeof world>>;
export const all = (w: World, tasks: TaskRecord[]): Promise<GateVerdict[]> => Promise.all(tasks.map((t) => w.gate.submit(t.id)));

export async function put(dir: string, path: string, text: string): Promise<void> {
  await mkdir(dirname(join(dir, path)), { recursive: true });
  await writeFile(join(dir, path), text);
}
