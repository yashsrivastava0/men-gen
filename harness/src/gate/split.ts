/** publish(batch): the ten steps, and the halving when the whole batch does not build or start (design 4.12). */
import type { AppModel, Problem, TaskRecord } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import type { Baseline } from './baseline.ts';
import { charge, leaveOpen, openFaults } from './faults.ts';
import { remember } from './kept.ts';
import { ownScreens, sharedFiles, isPicture, onlyScreens } from './kinds.ts';
import { judgeRunning } from './judge/running.ts';
import { judgeStill } from './judge/still.ts';
import { dropped, restored, withoutFailing } from './requests.ts';
import type { Preview } from './preview.ts';
import { publishStaged } from './publication.ts';
import type { GateQueue } from './queue.ts';
import { applyTask } from './steps/apply-task.ts';
import { buildAndStart, startScreens, webAhead } from './steps/build-batch.ts';
import { verifyLive } from './steps/verify-live.ts';
import { logAbout, verdictText } from './text.ts';
import type { GateDeps, Judgement, Staged } from './types.ts';
import { didNotRun, failWith, problemKey } from './types.ts';

export interface Line { d: GateDeps; queue: GateQueue; preview: Preview; live: Baseline; stop(why: string): Promise<void> }

/** What one batch spent its time on, step by step, for the build log (S12): idle time is explained from these lines. */
function stopwatch(g: Line, batch: TaskRecord[]) {
  const took: Record<string, number> = {};
  return {
    took,
    async time<T>(step: string, run: () => Promise<T>): Promise<T> {
      const from = g.d.clock.ms();
      try {
        return await run();
      } finally {
        took[step] = (took[step] ?? 0) + Math.round(g.d.clock.ms() - from);
      }
    },
    log(): void {
      const ms = Object.values(took).reduce((a, b) => a + b, 0);
      g.d.state.log({ kind: 'gate', result: 'ok', step: 'batch', tasks: batch.map((t) => t.id), roles: batch.map((t) => t.role), ms, took });
    },
  };
}

export async function publish(g: Line, batch: TaskRecord[]): Promise<void> {
  if (!batch.length) return;
  const watch = stopwatch(g, batch);
  // a batch that is halved or remade goes round again, and says its own times
  const after = await publishBatch(g, batch, watch).finally(watch.log);
  if (after) await after();
}

async function publishBatch(g: Line, batch: TaskRecord[], watch: ReturnType<typeof stopwatch>): Promise<void | (() => Promise<void>)> {
  const { d } = g;
  const checked = await watch.time('verify', () => verifyLive(d));
  if (!checked.ok) return () => g.stop(checked.why);
  const staged = await watch.time('stage', () => stage(g, batch, checked.commit));
  if (!staged) return () => publish(g, batch.filter((t) => g.queue.has(t.id)));

  const ahead = webAhead(d, d.paths.staging);
  const cheap = await watch.time('check', () => judgeAll(staged.tasks, (t) => judgeStill(d, g.live, t, staged)));
  const leaving = staged.tasks.filter((t) => cheap.get(t.id)!.verdict !== 'pass');
  if (leaving.length) {
    await ahead.stop();
    for (const t of leaving) await sendBack(g, t, cheap.get(t.id)!);
    return () => publish(g, staged.tasks.filter((t) => !leaving.includes(t)));
  }

  const build = await watch.time('build', () => buildAndStart(d, d.paths.staging, staged.model, 'gate', startScreens(staged.model, staged.tasks), !onlyScreens(staged.tasks), ahead));
  if (build.kind === 'did-not-run') {
    for (const t of staged.tasks) await sendBack(g, t, didNotRun(build.why));
    return;
  }
  const seen = build.problems.length ? await g.live.problemKeys() : new Set<string>();
  const fresh = build.problems.filter((p) => !seen.has(problemKey(p)));
  if (build.kind === 'fail' || fresh.length) {
    if (build.kind === 'ok') await build.built.running.stop();
    return () => batchFailed(g, staged.tasks, build.kind === 'fail' ? build.problems : fresh, build.kind === 'fail');
  }

  let judged: Map<string, Judgement>;
  try {
    judged = await watch.time('tests', () => judgeAll(staged.tasks, (t) => judgeRunning(d, g.live, t, staged, build.built)));
  } finally {
    await build.built.running.stop();
  }
  const failed = staged.tasks.filter((t) => judged.get(t.id)!.verdict !== 'pass');
  if (!failed.length) {
    const texts = new Map(await Promise.all(staged.tasks.map(async (t) => {
      const j = judged.get(t.id)!;
      return [t.id, await verdictText(t, { ...j, notes: [...j.notes, ...dropped(t)] })] as const;
    })));
    for (const t of staged.tasks) if (t.role !== 'test-writer') await leaveOpen(d, t.id, judged.get(t.id)!);
    const done = await watch.time('publish', () => publishStaged(d, g.preview, staged, build.built.app));
    if (!done.ok) return () => batchFailed(g, staged.tasks, done.problems, false);
    for (const t of staged.tasks) g.queue.settle(t.id, { verdict: 'pass', text: texts.get(t.id)!, faults: [], commit: staged.commit });
    return;
  }
  const passed = staged.tasks.filter((t) => !failed.includes(t));
  const alone: TaskRecord[] = [];
  for (const t of failed) {
    const j = judged.get(t.id)!;
    if (j.verdict === 'fail' && couldBeAnother(staged.model, t, staged.tasks)) alone.push(t);
    else await sendBack(g, t, j);
  }
  return async () => {
    await publish(g, passed);
    // judged again without the others beside it: now on the live that holds them, so a second failure is its own
    for (const t of alone) await publish(g, [t]);
  };
}

/** Steps 2 to 4. Null when a task left, so the batch must be made again. */
async function stage(g: Line, batch: TaskRecord[], base: string): Promise<Staged | null> {
  const { d } = g;
  await d.workspace.resetStaging(base).catch(() => d.workspace.resetStaging(base));
  let model: AppModel = await d.models.load(d.paths.staging);
  let commit = base;
  let note: Staged['note'] = null;
  const revision = d.state.build().shared_revision + 1;
  for (const task of batch) {
    const applied = await applyTask(d, task, model, base, revision);
    if (applied.kind === 'ok') {
      ({ commit, model } = applied);
      note ??= applied.note;
    } else if (applied.kind === 'conflict') {
      const now = await d.workspace.syncCopy(task);
      await d.state.saveTask({ ...restored(d.state.task(task.id)), base_commit: now, status: 'running', step: 'building' });
      g.queue.settle(task.id, { verdict: 'fail', conflict: true, faults: [], commit: null, text: `fail: ${applied.why}\nThis is not your mistake and no try was counted. Your copy is up to date now. Read those files again, repeat your change where it is needed and call done.` });
      return null;
    } else {
      d.state.log({ kind: 'error', result: 'fail', ...logAbout(task, task.done_failures ?? 0), why: applied.why });
      await sendBack(g, task, didNotRun(`harness: ${applied.why}`));
      return null;
    }
  }
  return { tasks: batch, base, commit, model, revision: note ? revision : null, note };
}

/** The whole batch does not build or start (or its preview did not): halve it until the faulty task is found. */
async function batchFailed(g: Line, tasks: TaskRecord[], problems: Problem[], noBuild: boolean): Promise<void> {
  const repairs = tasks.length === 1 && (tasks[0]!.role === 'shared-fixer' || tasks[0]!.role === 'fixer');
  if (noBuild && !repairs) {
    const live = await g.live.app();
    if (live.kind === 'fail') { // plain live is broken: charge nobody, hold these tasks until it is repaired
      const faults = await openFaults(g.d, live.problems, null, { charge: false, shared: true });
      const head = await g.d.workspace.head(g.d.paths.live);
      for (const t of tasks) g.queue.hold(t.id, { fault: faults[0]?.id ?? '', live: head });
      return;
    }
  }
  if (tasks.length === 1) return sendBack(g, tasks[0]!, failWith(problems));
  const middle = Math.ceil(tasks.length / 2);
  await publish(g, tasks.slice(0, middle));
  await publish(g, tasks.slice(middle));
}

/** A failure costs a try. A check that did not run costs none: the task is blocked and gives its folders back. */
export async function sendBack(g: Line, task: TaskRecord, j: Judgement): Promise<void> {
  const { d } = g;
  const failed = j.verdict === 'fail';
  // a shared fixer's failing request leaves; what else it made is judged and published again
  const rest = failed ? withoutFailing(d.state.task(task.id), j.problems) : null;
  if (rest) {
    await d.state.saveTask(rest);
    d.state.log({ kind: 'gate', result: 'fail', ...logAbout(task, task.done_failures ?? 0), why: `left out: ${dropped(rest).join('; ')}` });
    return publish(g, [d.state.task(task.id)]);
  }
  const faults = failed ? await charge(d, task.id, j.problems, j.log) : [];
  if (failed) await remember(d, task.id, j);
  const now = d.state.task(task.id);
  Object.assign(now, restored(now), failed
    ? { status: g.queue.isHeard(task.id) ? 'running' : 'pending', step: 'building' }
    : { status: 'blocked', step: 'blocked', holds_lease: false, brief: { ...now.brief, not_run: true, why: `The work is done and kept, but a check could not run${j.why ? `: ${j.why}` : ''}. Try again runs the check once more.` } });
  await d.state.saveTask(now);
  if (!failed) await d.state.leases.release(task.id);
  // `charge` has counted this one already: the line says the try that just failed, with the files it was made of
  d.state.log({ kind: 'gate', result: j.verdict, ...logAbout({ ...now, files: task.files }, (now.done_failures ?? 0) - (failed ? 1 : 0)), checks: j.problems.map((p) => p.check).slice(0, 20), why: j.why });
  g.queue.settle(task.id, { verdict: j.verdict, text: await verdictText(now, j), faults, commit: null });
}

async function judgeAll(tasks: TaskRecord[], judge: (t: TaskRecord) => Promise<Judgement>): Promise<Map<string, Judgement>> {
  return new Map(await Promise.all(tasks.map(async (t) => {
    const j = await judge(t).catch((error: unknown) => didNotRun(messageOf(error)));
    // a trial says "did-not-run: …" inside a problem when the machine, not the app, is at fault
    const skipped = j.problems.filter((p) => p.message.startsWith('did-not-run'));
    return [t.id, skipped.length && skipped.length === j.problems.length ? didNotRun(skipped[0]!.message) : j] as const;
  })));
}

/** Could another task of the batch have caused this screen's failure: a jump between them, a picture or a shared file? */
function couldBeAnother(model: AppModel, task: TaskRecord, batch: TaskRecord[]): boolean {
  const mine = ownScreens(task);
  const next = new Set(mine.flatMap((s) => Object.values(model.screens[s]?.actions ?? {}).flatMap((a) => [a.leads_to, ...a.other_ways.map((o) => o.leads_to)])));
  return batch.some((other) => other.id !== task.id && (
    sharedFiles(other).length > 0 || other.files.some(isPicture) || other.model_ops.length > 0
    || ownScreens(other).some((s) => next.has(s) || mine.some((m) => model.screens[s]?.opened_from.includes(m)))));
}

