/** Judges one task inside a change on a build of the change copy; a pass is committed there, never into live (design 4.10). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { FaultRecord, Gate, GateVerdict, Problem, StateStore, TaskRecord, TestRun } from '../../contracts/index.ts';
import { HarnessError, newId } from '../../core/index.ts';
import type { ChangesDeps } from '../deps.ts';
import { text } from '../deps.ts';
import { guardSharedChange } from '../requests/guard.ts';

const SIDE_BY_SIDE = new Set(['2b', '3', '4']); // screens are being built (design 4.11, step 7)

/**
 * The gate the workers' `done` should be given. A task inside a change is judged on the change copy; a shared fixer
 * that took an export away while screens are built is sent back before the gate; everything else goes to the gate.
 */
export function routeDone(gate: Gate, changes: { judge(task: string): Promise<GateVerdict> }, state: StateStore): Gate {
  const submit = async (id: string): Promise<GateVerdict> => {
    const t = state.task(id);
    if (t.change && !t.brief.by_code) return changes.judge(id);
    if (t.role === 'shared-fixer' && t.copy && SIDE_BY_SIDE.has(t.phase)) {
      const gone = await guardSharedChange({ beforeDir: state.paths.live, afterDir: t.copy, files: t.files.map((f) => f.path) });
      if (gone.length) {
        await state.saveTask({ ...t, status: 'running', step: 'building', done_failures: t.done_failures + 1 });
        return { verdict: 'fail', text: gone.map((g) => g.message).join('\n'), faults: [], commit: null };
      }
    }
    return gate.submit(id);
  };
  return { ...gate, submit };
}

async function countFaults(deps: ChangesDeps, task: TaskRecord, problems: Problem[]): Promise<string[]> {
  const now = deps.clock.now().toISOString();
  const ids: string[] = [];
  for (const f of deps.checks.faultsOf(problems, task.screen)) {
    const known = deps.state.faults().find((x) => x.key === f.key && x.status === 'open');
    const fault: FaultRecord = known ? { ...known, attempts: known.attempts + 1, last_seen: now } : { ...f, id: newId('flt'), status: 'open', attempts: 1, first_seen: now, last_seen: now };
    await deps.state.saveFault(fault);
    ids.push(fault.id);
  }
  const tries = { ...task.tries };
  for (const id of new Set(ids)) tries[id] = (tries[id] ?? 0) + 1;
  await deps.state.saveTask({ ...task, status: 'running', step: 'building', tries, done_failures: task.done_failures + 1 });
  return ids;
}

/** The first words of what went wrong, for whoever reads that something could not be run. */
const why = (problems: Problem[]): string => (problems[0] ? `: ${problems[0].message.slice(0, 200)}` : '');

/** Builds a folder, starts it and runs the tests of these screens on it. */
export async function runOn(deps: ChangesDeps, appDir: string, testsDir: string, screens: string[], name: string, typed = true): Promise<{ problems: Problem[]; run: TestRun | null }> {
  const model = await deps.models.load(appDir);
  const built = await deps.trials.buildWeb(appDir);
  if (!built.ok) return { problems: built.problems, run: null };
  const dataDir = join(deps.paths.trial, name);
  const running = await deps.trials.serve(built.app, { mode: 'test', dataDir });
  try {
    const problems = await deps.trials.startTest(running, model, screens.length ? screens : undefined);
    if (problems.length) return { problems, run: null };
    return { problems: [], run: await deps.trials.runTests(running, { appDir, testsDir, ...(screens.length ? { screens } : {}), typed, model }) };
  } finally {
    await running.stop();
    await rm(dataDir, { recursive: true, force: true });
  }
}

export async function judgeInChange(deps: ChangesDeps, id: string): Promise<GateVerdict> {
  const task = deps.state.task(id);
  const changeCopy = text(task.brief.change_copy);
  const copy = task.copy;
  if (!copy || copy === changeCopy) throw new HarnessError('harness', `The task ${id} needs its own copy, made from the change copy.`);
  /** The newest model of the change with this task's operations on it. */
  const applyOps = async (dir: string): Promise<string | null> => {
    if (!task.model_ops.length) return null;
    const applied = deps.models.apply(await deps.models.load(changeCopy), task.model_ops, { actor: 'editor', by: task.change!, add_only: false, user_change: true });
    if (!applied.ok) return `error refused: model operation ${applied.at + 1} no longer fits: ${applied.why}`;
    await deps.models.save(dir, applied.model);
    await deps.generators.generate(applied.model, dir);
    await deps.generators.seed(applied.model, dir);
    return null;
  };
  await deps.workspace.syncCopy(task, changeCopy); // what is built is the newest change copy plus this task's files
  const clash = await applyOps(copy);
  if (clash) {
    await deps.state.saveTask({ ...task, status: 'running' });
    return { verdict: 'fail', text: clash, faults: [], commit: null, conflict: true };
  }
  const model = await deps.models.load(copy);
  const fail = async (problems: Problem[], say: string): Promise<GateVerdict> => ({ verdict: 'fail', text: say, faults: await countFaults(deps, task, problems), commit: null });
  const notRun = async (why: string): Promise<GateVerdict> => {
    await deps.state.saveTask({ ...task, status: 'running' });
    return { verdict: 'did-not-run', text: `error not_run: ${why}. No try was counted.`, faults: [], commit: null };
  };

  const report = await deps.checks.check({ appDir: copy, task, model });
  if (report.verdict === 'did-not-run') return notRun(report.text);
  if (report.verdict === 'fail') return fail(report.steps.flatMap((s) => s.problems), report.text);

  if (task.role === 'test-writer') {
    const lint = await deps.checks.lintTests(copy, model, task.screen);
    if (lint.length) return fail(lint, lint.map((p) => p.message).join('\n'));
    // a new test must fail on the version before the change (design 8.5, Tests); a screen the change adds was not there
    if (!task.screen || (await deps.models.load(deps.paths.live)).screens[task.screen]) {
      const before = await runOn(deps, deps.paths.live, copy, task.screen ? [task.screen] : [], `${task.id}-before`, false);
      if (!before.run || before.run.verdict === 'did-not-run') return notRun(`the version before the change could not be tested${why(before.problems)}`);
      if (task.files.length && !before.run.results.some((r) => r.verdict === 'fail')) {
        return fail([{ check: 'tests-before', file: task.files[0]!.path, line: null, symbol: task.screen, message: 'The new tests pass on the version before the change, so they prove nothing.' }], 'error refused: every new test already passes on the version before this change. Make at least one test check what the wish changes.');
      }
    }
  } else {
    const screens = task.screen ? [task.screen] : task.screens.filter((s) => model.screens[s]);
    const { problems, run } = await runOn(deps, copy, changeCopy, screens, task.id);
    if (problems.length) return fail(problems, problems.map((p) => p.message).join('\n'));
    if (!run || run.verdict === 'did-not-run') return notRun(`the tests could not be run${why(run ? [] : problems)}`);
    // while the shared parts are made first, tests for the new behaviour are still waiting for the screens
    if (run.verdict === 'fail' && task.brief.stage !== 'shape') {
      const bad = run.results.filter((r) => r.verdict === 'fail');
      return fail(bad.map((r) => ({ check: r.id, file: null, line: null, symbol: null, message: r.message ?? r.title, ...(r.screen ? { screen: r.screen } : {}), book_lines: r.book_lines, ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}) })), bad.map((r) => `${r.id} ${r.title}: ${r.message ?? 'failed'}`).join('\n'));
    }
  }
  await applyOps(changeCopy);
  await deps.workspace.applyFiles(copy, changeCopy, task.files);
  const commit = await deps.workspace.commitAll(changeCopy, task.title, { 'Task-ID': task.id, Change: task.change!, ...(task.screen ? { Screen: task.screen } : {}) });
  const now = deps.state.task(id);
  await deps.state.saveTask({ ...now, status: 'done', step: 'done', holds_lease: false, waiting_on: null, outcome: { kind: 'done', say: now.outcome?.say ?? task.title, notes: now.outcome?.notes ?? null, commit } });
  await deps.state.leases.release(id);
  return { verdict: 'pass', text: 'done: passed and added to this change.', faults: [], commit };
}
