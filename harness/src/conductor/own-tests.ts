/**
 * A screen that opens, and only tests of its own stand in its way. A finished screen was once thrown away for a stub because
 * one wrong test of 34 failed (2027-01-01). So when its worker gives up or its tries are used up:
 *   1. work the gate has not seen as it stands goes there first: it may simply be right;
 *   2. the failing tests go to the judge by themselves, once, with the worker's words (the way of a `test_wrong` request);
 *   3. a test that was changed is run again over the same files, for nothing; otherwise one last try hears the answer;
 *   4. then the best try so far goes in as it is, if more than half of its tests pass. The others stay open (core/open-tests.ts).
 * A placeholder comes only after all that.
 */
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { ModelOp, OwnTests, RecordedFile, RequestItem, TaskRecord } from '../contracts/index.ts';
import { workKey, writeAtomic } from '../core/index.ts';
import { canStandIn } from './decide/retry.ts';
import { handover } from './handover.ts';
import type { Parts } from './parts.ts';

/** `brief.own`: how far this has come. */
export interface Own { /** the worker's words */ gave_up?: string; /** the request to the judge */ judge?: string; /** its answer was told */ heard?: boolean; /** the last try has begun */ last?: boolean; /** the work the builder itself handed in: never the same twice */ handed?: string }
export const ownOf = (t: TaskRecord): Own => (t.brief.own as Own | undefined) ?? {};

type Seen = OwnTests & { of: string };
type Kept = Seen & { files: RecordedFile[]; model_ops: ModelOp[]; dir: string };
/** The best try that passed the checks and the start test (written by gate/kept.ts). */
export const bestTry = (t: TaskRecord): Kept | undefined => t.brief.kept as Kept | undefined;

const TESTS_MOST = 12; // one judge reads them all

/** True when the task goes on from here; false when nothing of this can help. */
export async function ownTests(p: Parts, id: string, words: string): Promise<boolean> {
  const { d, tasks } = p;
  let task = d.state.task(id);
  if (!canStandIn(task) || !task.copy || task.brief.as_is) return false;
  const wrote = task.files.some((f) => f.action === 'write');
  const work = workKey(task);
  if (wrote && task.brief.gate_saw !== work && ownOf(task).handed !== work) {
    const report = await d.checks.check({ appDir: task.copy, task, model: await d.models.load(d.paths.live) });
    if (report.verdict === 'pass') return toGate(p, id, 'the work of a worker that gave up goes to the gate as it stands', { own: { ...ownOf(task), gave_up: words, handed: work } });
  }
  const now = task.brief.last_tests as Seen | undefined;
  const best = bestTry(task);
  if (!best) return false;
  if (now?.of !== workKey(task) || now.passed < best.passed) task = await takeBack(p, task, best);
  const own = ownOf(task);
  if (!own.judge) return best.passed > 0 && askJudge(p, task, best, words);
  if (!own.last) return lastTry(p, id);
  if (best.passed * 2 <= best.total) return false;
  return toGate(p, id, 'a screen goes in with tests of its own that fail', { as_is: true });
}

/** As if `done` had been called. `decide` hands it to the gate. */
async function toGate(p: Parts, id: string, what: string, brief: Record<string, unknown>): Promise<boolean> {
  const task = p.d.state.task(id);
  if (!(await p.d.state.leases.grant(id, task.lease))) return false;
  p.d.state.log({ kind: 'decision', result: 'ok', what, task: id, role: task.role, screen: task.screen });
  await p.tasks.patch(id, {
    status: 'publishing', step: 'publishing', holds_lease: true,
    outcome: { kind: 'done', say: `${task.title} is published.`, notes: { summary: 'Handed in by the builder; its worker had ended.', decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] }, commit: null },
  }, brief);
  return true;
}

/** The files of an earlier try take the place of the newest ones. */
async function takeBack(p: Parts, task: TaskRecord, kept: Kept): Promise<TaskRecord> {
  const { d } = p;
  for (const f of task.files.filter((x) => !kept.files.some((k) => k.path === x.path))) {
    const old = task.base_commit ? await d.workspace.showFile(d.paths.live, task.base_commit, f.path).catch(() => null) : null;
    if (old === null) await rm(join(task.copy!, f.path), { force: true });
    else await writeAtomic(join(task.copy!, f.path), old);
  }
  for (const f of kept.files) {
    if (f.action === 'delete') await rm(join(task.copy!, f.path), { force: true });
    else await writeAtomic(join(task.copy!, f.path), await readFile(join(kept.dir, f.path)));
  }
  d.state.log({ kind: 'decision', result: 'ok', what: 'an earlier try passed more tests and is taken back', task: task.id, role: task.role, screen: task.screen, passed: kept.passed, tests: kept.total });
  const { dir: _dir, files, model_ops, ...seen } = kept;
  return p.tasks.patch(task.id, { files, model_ops }, { last_tests: seen, gate_saw: kept.of });
}

async function askJudge(p: Parts, task: TaskRecord, seen: OwnTests, words: string): Promise<boolean> {
  // what its worker asked the judge itself is not asked again
  const before = p.d.state.requests().filter((r) => r.task === task.id && r.area === 'dispute' && (r.status === 'answered' || r.status === 'refused'));
  const judged = (test: string): boolean => before.some((r) => r.items.some((i) => [i.book_ref, i.detail?.name, i.detail?.book_line].includes(test) || i.what.includes(test)));
  const open = seen.failed.filter((f) => !judged(f.id));
  if (!open.length) {
    await p.tasks.patch(task.id, {}, { own: { ...ownOf(task), judge: before.at(-1)!.id, heard: true } });
    return lastTry(p, task.id);
  }
  const items: RequestItem[] = open.slice(0, TESTS_MOST).map((f) => ({
    kind: 'test_wrong', what: `${f.id} “${f.title}” fails, and ${seen.passed} of the ${seen.total} tests of this screen pass. Is the test right?`, why: words, book_ref: f.id,
    detail: { name: f.id, message: f.message, ...(f.expected ? { expected: f.expected } : {}), ...(f.got ? { got: f.got } : {}) },
  }));
  const request = await p.d.requests.dispute(task, items);
  p.d.state.log({ kind: 'decision', result: 'ok', what: 'the failing tests go to the judge', task: task.id, role: task.role, screen: task.screen, request: request.id, tests: items.map((i) => i.book_ref) });
  await p.tasks.patch(task.id, { status: 'pending', step: 'its tests are judged' }, { own: { ...ownOf(task), gave_up: undefined, judge: request.id } });
  return true;
}

/** Waits for the judge: no worker is started, and nothing is spent. */
export const atTheJudge = (t: TaskRecord): boolean => { const own = ownOf(t); return t.status === 'pending' && !!own.judge && !own.heard; };

/** The judge has answered. A changed test is run over the same files before a model is asked again. */
export async function afterJudge(p: Parts, id: string): Promise<boolean> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  const own = ownOf(task);
  const request = d.state.requests().find((r) => r.id === own.judge);
  const said = `The judge of the tests: ${request?.answer ?? 'gave no answer, so the tests stand.'}`;
  const brief = { own: { ...own, heard: true }, answers_given: [...((task.brief.answers_given as string[] | undefined) ?? []), said] };
  const changed = d.state.tasks().some((t) => t.status === 'done' && t.files.length > 0 && (t.brief.requests as string[] | undefined)?.includes(own.judge!));
  if (!changed) {
    await tasks.patch(id, {}, brief);
    return lastTry(p, id);
  }
  const asked = new Set(request?.items.map((i) => i.book_ref));
  const gone = d.state.faults().filter((f) => asked.has(f.check) && f.screen === task.screen && f.status === 'open');
  if (!(await toGate(p, id, 'the judge changed a test: the same files are tried again', brief))) return false;
  for (const f of gone) await d.state.saveFault({ ...f, status: 'dropped' }); // found by a test that is not there any more
  await tasks.patch(id, { tries: Object.fromEntries(Object.entries(task.tries).filter(([f]) => !gone.some((g) => g.id === f))) });
  return true;
}

/** One more `done`, by the strong model, which hears what the judge said. */
async function lastTry(p: Parts, id: string): Promise<boolean> {
  const task = p.d.state.task(id);
  const s = p.d.config.settings.tries;
  await p.tasks.patch(id, {
    status: 'pending', step: 'waiting', outcome: null, done_failures: Math.min(task.done_failures, s.per_task - 1),
    tries: Object.fromEntries(Object.entries(task.tries).map(([f, n]) => [f, Math.min(n, s.per_fault - 1)])),
  }, { own: { ...ownOf(task), last: true, gave_up: undefined }, strong: true, used_before: task.used, handover: await handover(p, task) });
  return true;
}
