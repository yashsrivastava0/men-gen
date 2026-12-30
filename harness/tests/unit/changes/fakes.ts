/** Small stand-ins for the parts around `changes`: real files in a temp folder, records in memory, time by hand. */
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AppModel, GateVerdict, ImpactReport, ModelOp, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, contains, FakeClock } from '../../../src/core/index.ts';
import type { ChangesDeps } from '../../../src/changes/index.ts';
import { fullTask } from '../../../src/changes/deps.ts';

export function smallModel(): AppModel {
  const screen = (id: string, title: string, group: string) => ({ id, title, group, job: `Shows ${title}.`, when_missing: '', parts: {}, inputs: {}, actions: { [`${id}.save`]: { word: `${id}.save` } } });
  const word = (text: string) => ({ text, at: '', placeholders: [], by: 'book' });
  return {
    model_version: 1, app: { name: 'Demo', languages: ['en'], about: ['A demo app.'], scheme: 'demo' }, roles: {}, journeys: {}, shared: {}, messages: {}, assets: {}, demo: { rows: [], recipes: {} }, components: {},
    things: { Task: { fields: { title: { name: 'title', type: 'text' } } } }, calls: { addTask: { in: {}, out: {} } },
    rules: { 'RUL-001': { text: 'A task has a name.', by: 'book' } },
    words: { en: { 'SCR-001.save': word('Save box'), 'SCR-002.save': word('Save box'), 'x.one': word('Hello') } },
    screens: Object.fromEntries(['One', 'Two', 'Three', 'Four'].map((t, i) => [`SCR-00${i + 1}`, screen(`SCR-00${i + 1}`, `${t} page`, i < 3 ? 'G1' : 'G2')])),
  } as unknown as AppModel;
}

export async function world(o: { live?: boolean; gate?: (task: TaskRecord) => Partial<GateVerdict> | Promise<Partial<GateVerdict>>; impact?: Partial<ImpactReport>; /** what the editor makes of the model in the change copy */ after?: (m: AppModel) => void; store?: 'memory' | 'pg'; migrate?: ChangesDeps['migrate'] } = {}) {
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'changes-')), 'app');
  const clock = new FakeClock();
  const put = async (dir: string, path: string, body: string) => {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), body);
  };
  await put(paths.live, 'frontend/kit/Button.tsx', 'export function Button() { return null; }\n');
  const box = <T extends { id: string }>() => {
    const rows = new Map<string, T>();
    return { all: () => [...rows.values()], save: async (r: T) => void rows.set(r.id, structuredClone(r)) };
  };
  const [tasks, requests, questions, faults, changes] = [box<TaskRecord>(), box<never>(), box<never>(), box<never>(), box<never>()];
  const says: { from: string; text: string }[] = [];
  const revisions: unknown[] = [];
  const publications: { app_version: string | null; tasks: string[]; revision: number | null }[] = [{ app_version: 'v1', tasks: [], revision: 1 }];
  const build = { id: 'bld_1', phase: '6', app_version: 'v1', shared_revision: 1, store: o.store ?? 'memory' };
  const listeners: ((e: unknown) => void)[] = [];
  const history: Record<string, string> = {};
  const state = {
    paths, build: () => build, tasks: tasks.all, task: (id: string) => structuredClone(tasks.all().find((t) => t.id === id)!), saveTask: async (t: TaskRecord) => { await tasks.save(t); for (const fn of listeners) fn({ type: 'task.changed', task: t.id }); },
    requests: requests.all, saveRequest: requests.save, questions: questions.all, saveQuestion: questions.save, faults: faults.all, saveFault: faults.save,
    changes: changes.all, saveChange: changes.save, chat: () => says, say: async (m: { from: string; text: string }) => void says.push(m), publications: () => publications,
    revisions: () => revisions, addRevision: async (n: unknown) => void revisions.push(n), verifications: () => [], log: () => undefined, emit: () => undefined,
    subscribe: (fn: (e: unknown) => void) => { listeners.push(fn); return () => undefined; },
    leases: { release: async () => undefined, grant: async () => true, overlaps: (a: string[], b: string[]) => a.some((x) => b.some((y) => contains(x, y))) },
  };
  let model = smallModel();
  const applied: ModelOp[] = [];
  const copies: string[] = [];
  const submitted: string[] = [];
  const removed: string[] = [];
  const deps = {
    paths, clock, state,
    config: { live: o.live ?? false, settings: { request: { max: 5, timeout_min: 15 }, change: { editor_screens: 2 }, task: { disputes_max: 1, minutes_max: 60 } } },
    workspace: {
      head: async () => 'c1', commitAll: async () => 'c2', syncCopy: async () => 'c1', applyFiles: async () => undefined,
      makeCopy: async (t: TaskRecord) => { copies.push(t.id); await mkdir(join(paths.work, t.id), { recursive: true }); return join(paths.work, t.id); },
      removeCopy: async (t: TaskRecord) => void removed.push(t.id),
      changedPaths: async () => [{ path: 'frontend/screens/SCR-001/Screen.tsx', action: 'write' as const }],
      showFile: async (_d: string, commit: string, path: string) => history[`${commit}:${path}`] ?? null,
    },
    processes: {}, modelPort: { ask: async () => ({ text: '{}', cost_micro_usd: 0 }) },
    models: {
      load: async (dir: string) => { const m = structuredClone(model); if (dir !== paths.live) o.after?.(m); return m; }, save: async () => [],
      apply: (m: AppModel, ops: ModelOp[]) => {
        if (ops.some((x) => x.op === 'field.add' && x.thing === 'Bad')) return { ok: false, at: 0, code: 'bad', why: 'No such thing.' };
        applied.push(...ops);
        return { ok: true, model: { ...m, model_version: m.model_version + 1 }, applied: ops, touched: [], warnings: [] };
      },
      impact: () => ({ screens: [{ id: 'SCR-001', why: ['uses it'] }], added: [], removed: [], calls: [], tests: [], shape_changed: false, look_changed: false, big: false, ...o.impact }),
    },
    generators: { generate: async () => ({ files: {} }), seed: async () => [], isGenerated: (p: string) => p.startsWith('shared/generated/') },
    ...(o.migrate ? { migrate: o.migrate } : {}), checks: {}, trials: { look: async () => ({ ok: true, picture: null, text: '', shot: null, problems: [] }) },
    gate: {
      submit: async (id: string) => {
        submitted.push(id);
        const task = state.task(id);
        const v = { verdict: 'pass', text: '', faults: [], commit: 'c3', ...(await o.gate?.(task)) } as GateVerdict;
        if (v.verdict === 'pass') {
          if (task.change) build.app_version = `v${Number(build.app_version.slice(1)) + 1}`;
          else build.shared_revision += 1;
          publications.push({ app_version: task.change ? build.app_version : null, tasks: [id], revision: task.change ? null : build.shared_revision });
        }
        await state.saveTask({ ...task, status: v.verdict === 'pass' ? 'done' : 'failed' });
        return v;
      },
      restore: async () => { build.app_version = `v${Number(build.app_version.slice(1)) + 1}`; publications.push({ app_version: build.app_version, tasks: [], revision: null }); },
    },
  } as unknown as ChangesDeps;
  const add = async (part: Partial<TaskRecord>) => {
    const t = fullTask(deps, { status: 'running', kind: 'screen', role: 'screen', phase: '4', ...part });
    await state.saveTask(t);
    return t;
  };
  /** Lets background promises finish. */
  const settleDown = async () => { for (let i = 0; i < 25; i += 1) await new Promise((r) => setImmediate(r)); };
  return { deps, state, clock, paths, put, add, settleDown, applied, copies, removed, submitted, says, revisions, history, setModel: (m: AppModel) => { model = m; }, read: (p: string) => readFile(p, 'utf8') };
}
