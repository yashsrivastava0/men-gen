/** A pretend harness: every port is a small fake over one "disk", so a build can be killed after any save and started again. */
import { readFileSync } from 'node:fs';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';
import type {
  AppModel, BuildRecord, ChangeRecord, FaultRecord, Finding, HarnessEvent, PublicationRecord, QuestionRecord, RequestRecord, Settings, SharedNote,
  OwnTests, Problem, TaskRecord, VerificationRecord, WorkerResult, WorkerSpec,
} from '../../../src/contracts/index.ts';
import { contains, FakeClock, newId, sha256, workKey, writeAtomic } from '../../../src/core/index.ts';
import type { ChangesDeps } from '../../../src/changes/deps.ts';
import { createRequests } from '../../../src/changes/requests/service.ts';
import { closeFaults, leaveOpen } from '../../../src/gate/faults.ts';
import { remember } from '../../../src/gate/kept.ts';
import type { GateDeps } from '../../../src/gate/types.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { createConductor } from '../../../src/conductor/index.ts';

export interface Disk {
  build: BuildRecord; tasks: TaskRecord[]; requests: RequestRecord[]; questions: QuestionRecord[]; faults: FaultRecord[]; findings: Finding[];
  changes: ChangeRecord[]; publications: PublicationRecord[]; revisions: SharedNote[]; verifications: VerificationRecord[]; events: HarnessEvent[]; spent: number;
}
export const settings = (): Settings => parse(readFileSync(join(import.meta.dirname, '../../../config/settings.yaml'), 'utf8')) as Settings;

const GROUPS: Record<string, string[]> = { G1: ['SCR-001', 'SCR-002', 'SCR-003'], G2: ['SCR-004', 'SCR-005', 'SCR-006'], G3: ['SCR-007', 'SCR-008'] };
export const pretendModel = (): AppModel => ({
  source: { label: 'STAND-IN' }, groups: Object.fromEntries(Object.entries(GROUPS).map(([id, screens]) => [id, { root: screens[0], name: id, screens }])),
  screens: Object.fromEntries(Object.entries(GROUPS).flatMap(([group, ids]) => ids.map((id) => [id, { id, title: `Screen ${id}`, group }]))),
  calls: { a: { area: 'tasks' }, b: { area: 'boxes' } }, shared: {}, journeys: { 'FLW-001': { name: 'Main', steps: [{ screen: 'SCR-001' }, { screen: 'SCR-004' }] } },
  examples: ['SCR-001', 'SCR-004'], hard_screen: 'SCR-005',
}) as unknown as AppModel;

export function newDisk(): Disk {
  const build = {
    id: 'bld_1', app: 'x', name: 'X', phase: '0', status: 'running', paused_because: null, book_dir: '/nowhere', book_hash: '', app_version: 'v0', shared_revision: 0,
    answers: { country: 'IN', currency: 'INR' }, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory', versions: { harness: '1', runtime: '1', template: '1', node: '24' }, created: '', updated: '',
  } as BuildRecord;
  return { build, tasks: [], requests: [], questions: [], faults: [], findings: [], changes: [], publications: [], revisions: [], verifications: [], events: [], spent: 0 };
}

export interface Script {
  /** may this publish pass? called with the task's key and the job that worked on it */
  gate?: (key: string, job: string) => boolean;
  worker?: (spec: WorkerSpec, key: string) => WorkerResult['kind'] | null;
  verify?: () => 'pass' | 'did-not-run';
  /** how a screen's own tests go at the gate: the files are then real ones, and so are the request service and what the gate keeps */
  own?: (o: { key: string; job: string; times: number; task: TaskRecord }) => OwnTests | null;
  /** screen -> the screen its button leads to */
  leads?: Record<string, string>;
  /** what the judge of a test does */
  judge?: 'changes' | 'stands';
  /** what the worker says when it ends with `cannot` */
  says?: string;
  /** how long it takes to write down where a worker stood */
  handoverMs?: number;
  settings?: (s: Settings) => void;
  cost?: number;
  /** what the build log got, and what a stopped worker says why */
  log?: (line: Record<string, unknown>) => void;
  why?: string;
}
export interface Life {
  conductor: ReturnType<typeof createConductor>; clock: FakeClock; disk: Disk; saves: () => number; dead: () => boolean; die: () => void;
  starts: { key: string; job: string; at: number }[]; most: () => number; overlaps: string[]; pauses: () => number;
}

const never = <T>(): Promise<T> => new Promise(() => {});
/** Records are never changed in place, so a shallow list is a safe picture of the disk (and 5 times faster than a deep copy). */
const copyOf = <T>(x: T): T => (Array.isArray(x) ? [...x] : x && typeof x === 'object' ? { ...x } : x) as T;
const root = mkdtempSync(join(tmpdir(), 'conductor-'));
/** One live folder for each disk: the only files in it are the journey tests that were published. */
const lives = new WeakMap<Disk, string>();
const liveOf = (disk: Disk): string => lives.get(disk) ?? lives.set(disk, mkdtempSync(join(root, 'live-'))).get(disk)!;

export function live(disk: Disk, script: Script = {}, killAfter = Infinity): Life {
  const clock = new FakeClock();
  const s = settings();
  script.settings?.(s);
  let saves = 0;
  let dead = false;
  let pauses = 0;
  const put = async (write: () => void): Promise<void> => {
    if (dead) return never();
    write();
    saves += 1;
    if (saves >= killAfter)  { dead = true; return never(); }
  };
  const heard = new Set<(e: HarnessEvent) => void>();
  const upsert = <T extends { id: string }>(list: T[], x: T) => () => { const i = list.findIndex((y) => y.id === x.id); if (i < 0) list.push(copyOf(x)); else list[i] = copyOf(x); };
  const hit = (a: string[], b: string[]): boolean => a.some((x) => b.some((y) => contains(x, y) || contains(y, x)));
  const state = {
    paths: {}, lock: async () => ({ release: async () => {} }), build: () => copyOf(disk.build), hasBuild: () => true,
    saveBuild: async (c: Partial<BuildRecord>) => { await put(() => { if (c.status === 'paused') pauses += 1; Object.assign(disk.build, copyOf(c)); }); return copyOf(disk.build); },
    tasks: () => copyOf(disk.tasks), task: (id: string) => copyOf(disk.tasks.find((t) => t.id === id)!), saveTask: async (t: TaskRecord) => { await put(upsert(disk.tasks, t)); for (const f of heard) f({ type: 'task.changed', task: t.id } as HarnessEvent); },
    requests: () => copyOf(disk.requests), saveRequest: (r: RequestRecord) => put(upsert(disk.requests, r)), questions: () => copyOf(disk.questions), saveQuestion: (q: QuestionRecord) => put(upsert(disk.questions, q)),
    faults: () => copyOf(disk.faults), saveFault: (f: FaultRecord) => put(upsert(disk.faults, f)), findings: () => copyOf(disk.findings), saveFinding: (f: Finding) => put(upsert(disk.findings, f)),
    changes: () => copyOf(disk.changes), publications: () => copyOf(disk.publications), addPublication: (x: PublicationRecord) => put(() => disk.publications.push(copyOf(x))),
    revisions: () => copyOf(disk.revisions), verifications: () => copyOf(disk.verifications), addVerifications: (v: VerificationRecord[]) => put(() => disk.verifications.push(...copyOf(v))),
    ledger: { add: async () => {}, spent: () => disk.spent }, log: (l: Record<string, unknown>) => script.log?.(l), emit: (type: string, data: Record<string, unknown>) => { if (!dead) disk.events.push({ seq: disk.events.length + 1, ts: '', type, data } as HarnessEvent); },
    events: () => disk.events, subscribe: () => () => {}, flush: async () => {},
    leases: {
      grant: async (id: string, paths: string[]) => (dead ? never<boolean>() : !disk.tasks.some((t) => t.id !== id && t.holds_lease && hit(t.lease, paths))),
      release: async () => {}, rebuild: async () => {},
    },
  };
  const overlaps: string[] = [];
  const working = new Set<string>();
  let most = 0;
  const starts: Life['starts'] = [];
  let queued = 0;
  const jobOf = new Map<string, string>();
  const judgedTimes = new Map<string, number>();
  const gateDeps = () => deps as unknown as GateDeps;

  const gate = {
    queueLength: () => queued, idle: () => queued === 0, tick: () => {}, startPreview: async () => ({ url: 'http://localhost:1' }), stopPreview: async () => {}, restore: async () => ({ app_version: 'v2' }), moveTemplate: async () => ({ ok: true, say: '' }),
    recover: async () => { for (const x of disk.publications) for (const id of x.tasks) await record(id, x.commit); },
    submit: async (id: string) => {
      queued += 1;
      await clock.sleep(2000);
      const t = state.task(id);
      const key = String(t.brief.key);
      const own = t.brief.placeholder || !t.screen || !['screen', 'example', 'fixer'].includes(t.role) ? null : script.own?.({ key, job: jobOf.get(id) ?? '', times: (judgedTimes.set(key, (judgedTimes.get(key) ?? 0) + 1)).get(key)!, task: t }) ?? null;
      if (own) { // as gate/results.ts and gate/judge/running.ts do it
        const row = (check: string, verdict: 'pass' | 'fail') => ({ item: check === 'gate.screen' ? t.screen! : check, check, screen: t.screen, verdict, unsteady: false, fingerprint: '', commit: '', at: clock.now().toISOString() });
        await state.addVerifications([...own.failed.map((f) => row(f.id, 'fail')), row('gate.screen', own.failed.length ? 'fail' : 'pass')]);
        const j = { verdict: 'fail' as const, problems: [], why: '', notes: [], tests: own };
        const goes = !own.failed.length || (t.brief.as_is && own.passed * 2 > own.total);
        if (goes) {
          await leaveOpen(gateDeps(), id, j);
          await closeFaults(gateDeps(), state.task(id));
        }
        else {
          const tries = { ...t.tries };
          for (const f of own.failed) tries[`flt_${key}_${f.id}`] = (tries[`flt_${key}_${f.id}`] ?? 0) + 1;
          for (const f of own.failed) await state.saveFault({ id: `flt_${key}_${f.id}`, key: f.id, group: f.id, screen: t.screen, check: f.id, file: null, symbol: null, code: 'x', message: f.message, expected: null, got: null, book_lines: [], sorted_as: 'app', status: 'open', attempts: 1, first_seen: '', last_seen: '' });
          await state.saveTask({ ...state.task(id), status: 'running', tries, done_failures: t.done_failures + 1 });
          await remember(gateDeps(), id, j);
          queued -= 1;
          return { verdict: 'fail', text: own.failed.map((f) => f.message).join('; '), faults: [], commit: null };
        }
      }
      if (!t.brief.placeholder && !(script.gate?.(key, jobOf.get(id) ?? '') ?? true)) {
        const flt = `flt_${key}`;
        await state.saveFault({ id: flt, key: flt, group: flt, screen: t.screen, check: 'T-1', file: `frontend/screens/${t.screen}/Screen.tsx`, symbol: null, code: 'x', message: 'wrong', expected: null, got: null, book_lines: [], sorted_as: 'app', status: 'open', attempts: (t.tries[flt] ?? 0) + 1, first_seen: '', last_seen: '' });
        await state.saveTask({ ...state.task(id), status: 'running', tries: { ...t.tries, [flt]: (t.tries[flt] ?? 0) + 1 }, done_failures: t.done_failures + 1, brief: { ...t.brief, gate_saw: workKey(t), last_tests: undefined } });
        queued -= 1;
        return { verdict: 'fail', text: 'wrong', faults: [flt], commit: null };
      }
      const commit = `c${disk.publications.length + 1}`;
      await state.addPublication({ id: newId('pub'), state: 'recorded', tasks: [id], commit, previous_commit: '', revision: null, app_version: null, at: '' });
      await record(id, commit);
      queued -= 1;
      return { verdict: 'pass', text: 'ok', faults: [], commit };
    },
  };
  async function record(id: string, commit: string): Promise<void> {
    const t = state.task(id);
    if (t.status === 'done' || t.status === 'placeholder') return;
    const status = t.brief.placeholder ? 'placeholder' as const : 'done' as const;
    if (t.kind === 'journey-tests') { // phase 5 looks for the file
      mkdirSync(join(liveOf(disk), 'tests', t.area!), { recursive: true });
      writeFileSync(join(liveOf(disk), 'tests', t.area!, 'journey.spec.ts'), '');
    }
    await state.saveTask({ ...t, status, holds_lease: false, outcome: { kind: status, say: t.outcome?.say ?? 'ok', notes: null, commit } });
  }

  async function work(spec: WorkerSpec): Promise<WorkerResult> {
    const id = spec.task.id;
    const key = String(spec.task.brief.key);
    const end = (kind: WorkerResult['kind']): WorkerResult => { working.delete(id); return { kind, why: script.why ?? kind, used: spec.task.used, lastResults: [] }; };
    starts.push({ key, job: spec.job, at: clock.ms() });
    jobOf.set(id, spec.job);
    for (const other of working) {
      const o = state.task(other);
      if (o.id !== id && hit(o.lease, spec.task.lease)) overlaps.push(`${key} and ${String(o.brief.key)}`);
    }
    for (let round = 0; round < 3; round += 1) {
      await spec.notes();
      working.add(id);
      most = Math.max(most, working.size);
      await clock.sleep(5000);
      disk.spent += script.cost ?? 0;
      const said = script.worker?.(spec, key);
      if (said === 'cannot' && script.says) await state.saveTask({ ...state.task(id), outcome: { kind: 'cannot', say: script.says, notes: null, commit: null } });
      if (said) return end(said);
      if (script.own && spec.task.brief.dispute && script.judge !== 'changes') { // the judge leaves the test as it is
        working.delete(id);
        await state.saveTask({ ...state.task(id), status: 'done', holds_lease: false, outcome: { kind: 'done', say: 'ok', notes: { summary: 'The book says so.', decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] }, commit: 'c' } });
        return end('done');
      }
      if (spec.task.role === 'reviewer') return end('done');
      working.delete(id);
      const path = `${spec.task.lease[0] ?? 'x'}a.ts`;
      const text = `${key} round ${starts.length} ${round}`;
      if (script.own) await writeAtomic(join(root, 'work', id, path), text);
      await state.saveTask({ ...state.task(id), status: 'publishing', files: [{ path, action: 'write', sha256: script.own ? sha256(text) : '' }] });
      const verdict = await gate.submit(id);
      if (verdict.verdict === 'pass') return end('done');
      const tries = Math.max(...Object.values(state.task(id).tries));
      if (tries >= (spec.job === 'fixer-try3' ? 3 : 2)) return end('tries_used');
    }
    return end('stalled');
  }

  const model = pretendModel();
  for (const [from, to] of Object.entries(script.leads ?? {})) Object.assign(model.screens[from]!, { actions: { go: { leads_to: to, other_ways: [] } } });
  const LEASES: Record<string, (t: Pick<TaskRecord, 'screen' | 'screens' | 'area' | 'brief'>) => string[]> = {
    rules: () => ['shared/rules/'], kit: () => ['frontend/kit/'], data: () => ['shared/demo/'], calls: (t) => [`shared/calls/${t.area}/`], example: (t) => [`frontend/screens/${t.screen}/`],
    screen: (t) => [`frontend/screens/${t.screen}/`], fixer: (t) => (t.brief.paths as string[]) ?? [], 'test-writer': (t) => [t.area ? `tests/${t.area}/` : `tests/${t.screen}/`], 'shared-fixer': (t) => (t.area === 'look' ? ['frontend/kit/'] : ['shared/calls/']), backend: (t) => [`backend/${t.area}/`],
  };
  const pass = { verdict: 'pass', steps: [], text: '' };
  const deps = {
    paths: { root, live: liveOf(disk), inputs: join(root, 'inputs'), work: join(root, 'work'), staging: '', trial: join(root, 'trial'), data: '', state: join(root, 'state'), logs: join(root, 'logs'), shots: '', preview: '', libraries: '', template: join(root, 'none') },
    config: { settings: s, models: {}, live: false, keys: { anthropic: false, openai: false, google: false, pexels: false } },
    clock, state, processes: { killAll: async () => {}, killLeftovers: async () => {} },
    workspace: {
      initLive: async () => {}, head: async () => 'c0', commitAll: async () => 'c0', makeCopy: async (t: TaskRecord) => join(root, 'work', t.id), syncCopy: async () => 'c0', removeCopy: async () => {}, tag: async () => {},
      linkLibraries: async () => {}, cleanLeftovers: async () => {}, freeDiskGb: async () => 100, showFile: async () => null,
    },
    models: { load: async () => model, save: async () => [], check: () => [] }, planGroups: () => model.groups, pickExamples: () => model.examples, pickHardScreen: () => model.hard_screen,
    generators: { generate: async () => ({ files: {} }), seed: async () => [], verify: async () => ({ same: true, different: [] }), placeholder: () => 'placeholder', isStub: () => false },
    intake: async () => ({ report: { result: 'ready', blockers: [], questions: [], warnings: [], info: [], not_built: [], guessed: [], estimate: { cost_micro_usd: 0, minutes: 0, note: '' } }, model, bookHash: 'h' }),
    modelPort: { resolve: (job: string, o?: { backup?: boolean }) => ({ record: { vendor: o?.backup ? 'v' : 'v', price: { input: 0, output: 0 } }, output: 0, job }), room: () => true, warmed: () => true, probe: async () => [] },
    context: { build: async () => ({ system: [], group: null, task: '', hash: 'h', tokens: 1, pictures: [] }), noteText: () => 'note', faultNote: async () => 'fault note', handover: async () => { if (script.handoverMs) await clock.sleep(script.handoverMs); return 'handover'; } },
    roleOf: (name: string) => ({ name, tools: [], lease: LEASES[name] ?? (() => []), noRead: () => [], mayReadInputs: false, copyHasTests: false, skills: [] }), toolbox: { toolsFor: () => [] },
    runner: { run: (spec: WorkerSpec) => {
      let stop: (r: WorkerResult) => void = () => {};
      const stopped = new Promise<WorkerResult>((r) => (stop = r));
      const quit = (kind: WorkerResult['kind']) => () => { working.delete(spec.task.id); if (state.task(spec.task.id).status !== 'publishing') stop({ kind, why: kind, used: spec.task.used, lastResults: [] }); };
      return { conversation: spec.conversation, result: Promise.race([work(spec), stopped]), pause: quit('paused'), stop: async () => quit('cancelled')() };
    } },
    checks: { checklist: () => [{ item: 'SCR-002.t1', screen: 'SCR-002', kind: 'line', tags: ['money'], needed: true, text: '' }], check: async () => pass, whole: async () => ({ ...pass, verdict: script.verify?.() ?? 'pass' }), faultsOf: script.own ? (ps: Problem[], screen: string | null) => ps.map((x) => ({ key: x.check, group: x.check, screen, check: x.check, file: null, symbol: null, code: 'x', message: x.message, expected: null, got: null, book_lines: [], sorted_as: 'app' })) : () => [], report: () => 'report', fingerprint: async () => 'f' },
    trials: { buildWeb: async () => ({ ok: true, app: {} }), serve: async () => ({ stop: async () => {} }), startTest: async () => [], runTests: async () => ({ verdict: 'pass', results: [], console: [] }), closeTask: async () => {}, closeAll: async () => {}, queueLength: () => 0 },
    gate, requests: { tick: async () => [], settle: async () => {}, open: () => [] }, changes: { tick: async () => [], settle: async () => {}, wish: async () => ({ say: '' }), cancel: async () => {}, retry: async () => {} },
    backend: { plan: () => [{ area: 'tasks', title: 'Database for tasks' }], ready: async () => ({ ok: true, say: '' }), join: async () => ({ ok: true, say: '' }) },
  } as unknown as ConductorDeps;
  if (script.own) Object.assign(deps, { requests: createRequests({ ...deps, state: { ...state, subscribe: (f: (e: HarnessEvent) => void) => { heard.add(f); return () => heard.delete(f); } } } as unknown as ChangesDeps) });
  return { conductor: createConductor(deps), clock, disk, saves: () => saves, dead: () => dead, die: () => { dead = true; }, starts, most: () => most, overlaps, pauses: () => pauses };
}

/** Moves the clock until the promise settles or the process "dies". */
export async function drive(l: Life, promise: Promise<unknown>, steps = 3000): Promise<void> {
  let over = false;
  let error: unknown;
  promise.then(() => (over = true), (e: unknown) => { over = true; error = e; });
  let quiet = 0;
  let seen = -1;
  for (let i = 0; i < steps; i += 1) {
    // the skeleton and placeholders write real files: give the disk real time when nothing was saved for a while
    quiet = l.saves() === seen ? quiet + 1 : 0;
    seen = l.saves();
    if (quiet > 10) await new Promise((r) => setTimeout(r, 5));
    for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
    if (over || l.dead()) break;
    await l.clock.advance(1000);
  }
  if (error) throw error;
  if (!over && !l.dead()) throw new Error(`The build never came to rest: ${l.disk.build.phase} ${l.disk.tasks.filter((t) => t.status !== 'done').map((t) => `${String(t.brief.key)}=${t.status}`).join(' ')}`);
}

/** Plays the user until the second yes: resume after a crash, yes to everything. */
export async function play(l: Life): Promise<void> {
  for (let turn = 0; turn < 20 && !l.dead(); turn += 1) {
    await drive(l, l.conductor.start());
    if (l.dead()) return;
    const b = l.disk.build;
    if (b.status === 'finished') return;
    const q = l.disk.questions.find((x) => x.answer === null);
    if (b.status === 'paused') await drive(l, l.conductor.act({ do: 'resume' }));
    else if (q) await drive(l, l.conductor.act({ do: 'answer', question: q.id, text: q.options[0]! }));
    else throw new Error(`Stuck: ${b.phase} ${b.status} ${b.paused_because}`);
  }
}
