/** A real temp copy with small fakes for the parts the tools call. */
import { mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { CheckReport, Finding, GateVerdict, ModelOp, QuestionRecord, RoleDefinition, TaskRecord, ToolName, ToolResult } from '../../../src/contracts/index.ts';
import { contains, sha256, systemClock } from '../../../src/core/index.ts';
import { createTools } from '../../../src/tools/index.ts';
import type { ToolDeps } from '../../../src/tools/index.ts';

export async function bench(o: { role?: Partial<RoleDefinition>; task?: Partial<TaskRecord>; files?: Record<string, string>; deps?: Record<string, unknown> } = {}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'tools-')));
  const copy = join(root, 'work/tsk_1');
  const files: Record<string, string> = { 'frontend/screens/SCR-006/Screen.tsx': 'one\ntwo\nthree\n', 'shared/generated/app.ts': 'x\n', 'package.json': '{}\n', ...o.files };
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(copy, path)), { recursive: true });
    await writeFile(join(copy, path), text);
  }
  await mkdir(join(root, 'inputs'), { recursive: true });
  const task = {
    id: 'tsk_1', build: 'bld_1', kind: 'screen', role: 'screen', screen: 'SCR-006', screens: [], status: 'running', step: 'building', attempt: 1,
    lease: ['frontend/screens/SCR-006/'], holds_lease: true, copy, files: [], model_ops: [], base_commit: 'base', requests: 0, disputes: 0, change: null, brief: {}, outcome: null, waiting_on: null, ...o.task,
  } as unknown as TaskRecord;
  const tasks = new Map([[task.id, task]]);
  const calls = { statuses: [] as string[], gate: 0, requests: 0 };
  const plan = { checks: [] as CheckReport[], gate: [] as GateVerdict[], stub: 'STUB' };
  const pass: CheckReport = { verdict: 'pass', steps: [], text: 'check: pass' };
  const model = { look: { pictures: 'warm light' }, screens: { 'SCR-006': { name: 'order' }, 'SCR-007': { name: 'other' } } };
  const questions: QuestionRecord[] = [];
  const findings: Finding[] = [];
  const listeners = new Set<() => void>();
  const deps = {
    paths: { root, live: join(root, 'live'), inputs: join(root, 'inputs'), libraries: join(root, 'libraries') },
    config: { settings: { checks: { max: 2 }, write: { max_bytes: 5000 }, pictures: { max: 2, max_side_px: 100 }, request: { max: 2, timeout_min: 15 }, task: { disputes_max: 1 } }, keys: {}, live: false, models: {} },
    clock: systemClock,
    state: {
      task: (id: string) => structuredClone(tasks.get(id)!), tasks: () => [...tasks.values()],
      saveTask: async (t: TaskRecord) => { calls.statuses.push(t.status); tasks.set(t.id, structuredClone(t)); },
      questions: () => questions, saveQuestion: async (q: QuestionRecord) => { const at = questions.findIndex((x) => x.id === q.id); if (at < 0) questions.push(q); else questions[at] = q; for (const f of listeners) f(); },
      subscribe: (f: () => void) => { listeners.add(f); return () => listeners.delete(f); }, say: async () => ({}), emit: () => {}, saveFinding: async (f: Finding) => void findings.push(f), log: () => {},
      requests: () => [], changes: () => [], build: () => ({ phase: '4' }),
      leases: { covers: (lease: string[], path: string) => lease.some((l) => contains(l, path)), holderOf: () => null },
    },
    workspace: { showFile: async (_d: string, _c: string, path: string) => files[path] ?? null },
    checks: { quick: async () => [], check: async () => plan.checks.shift() ?? pass },
    gate: { submit: async () => { calls.gate += 1; return plan.gate.shift() ?? { verdict: 'pass', text: 'published', faults: [], commit: 'c1' }; } },
    requests: { make: async () => { calls.requests += 1; return { status: 'answered', text: 'Use Stepper.', revision: 14 }; } },
    models: { load: async () => model, save: async () => [], apply: (_m: unknown, ops: ModelOp[]) => (ops[0]!.op === 'look.set' ? { ok: true, model, applied: ops, touched: ['look'], warnings: [] } : { ok: false, at: 0, code: 'no', why: 'only the look' }) },
    generators: { isGenerated: (p: string) => p.endsWith('.gen.ts'), isStub: (t: string) => t.includes(plan.stub), generate: async () => ({ files: {} }), seed: async () => [] },
    processes: {}, trials: {}, pictures: {}, ...o.deps,
  } as unknown as ToolDeps;
  const role: RoleDefinition = { name: 'screen', tools: ['read', 'grep', 'glob', 'edit', 'write', 'check', 'request', 'done', 'cannot'], lease: () => [], noRead: () => ['shared/calls/'], mayReadInputs: false, copyHasTests: false, skills: [], ...o.role };
  const box = createTools(deps).toolsFor(role, task);
  const run = (name: ToolName, input: Record<string, unknown>): Promise<ToolResult> => box.find((t) => t.name === name)!.run(input, { signal: new AbortController().signal, task });
  return {
    root, copy, calls, plan, run, box, questions, findings, state: deps.state,
    now: () => tasks.get('tsk_1')!, set: (change: Partial<TaskRecord>) => void tasks.set('tsk_1', { ...tasks.get('tsk_1')!, ...change }),
    text: (path: string) => readFile(join(copy, path), 'utf8'), hash: async (path: string) => sha256(await readFile(join(copy, path))),
  };
}
export const SCREEN = 'frontend/screens/SCR-006/Screen.tsx';
