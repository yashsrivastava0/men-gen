/** Rule and call tests, which need no browser. A skipped test waits for its subject and never blocks (decision A1). */
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Problem, TaskRecord, TestRun } from '../../contracts/index.ts';
import { noCallIn } from '../../core/index.ts';
import { copyApp } from '../app-copy.ts';
import type { Baseline } from '../baseline.ts';
import type { GateDeps, Judgement, Staged } from '../types.ts';
import { PASS, didNotRun, failWith, problem } from '../types.ts';

type Result = TestRun['results'][number];
const none = (run: TestRun): boolean => run.results.every((r) => /no tests were found/.test(r.message ?? ''));
const ranNothing = (run: TestRun): boolean => run.results.every((r) => r.verdict === 'did-not-run' && !/skipped/.test(r.message ?? ''));

export async function judgeUnits(d: GateDeps, live: Baseline, task: TaskRecord): Promise<Judgement> {
  const run = await d.trials.runUnits({ appDir: d.paths.staging, testsDir: d.paths.staging });
  if (none(run)) return { ...PASS, notes: ['not run: there are no rule or call tests yet'] };
  if (ranNothing(run)) return didNotRun(run.results[0]?.message ?? 'The rule and call tests did not run.');
  const failed = run.results.filter((r) => r.verdict === 'fail' && !(r.unsteady && !r.guards.length));
  const notes = run.results.filter((r) => r.unsteady && !r.guards.length).map((r) => `unsteady, not counted as passed: ${r.id} ${r.title}`);
  // a call worker answers for its own calls; what others have not written yet fails on plain live too
  const mine = task.files.flatMap((f) => (f.path.startsWith('shared/calls/') ? [f.path.split('/').pop()!.replace(/\.ts$/, '')] : []));
  const own = (r: Result): boolean => task.role === 'rules' || mine.some((name) => `${r.id} ${r.title}`.includes(name));
  const others = failed.filter((r) => !own(r));
  const known = others.length ? new Set((await live.units()).results.filter((r) => r.verdict === 'fail').map((r) => `${r.id}|${r.title}`)) : new Set<string>();
  const problems = failed.filter((r) => own(r) || !known.has(`${r.id}|${r.title}`)).map(asProblem);
  return problems.length ? { ...failWith(problems), notes } : { ...PASS, notes };
}

/** The tests of this task that stopped before any call. They fail on empty handlers and would fail on right ones too. */
async function neverCalled(d: GateDeps, task: TaskRecord, failed: Result[]): Promise<Problem[]> {
  const stopped = failed.filter((r) => noCallIn([r.message ?? '']));
  if (!stopped.length) return [];
  const own = await Promise.all(task.files.filter((f) => f.action === 'write' && f.path.startsWith('tests/calls/'))
    .map(async (f) => ({ path: f.path, text: await readFile(join(d.paths.staging, f.path), 'utf8') })));
  return stopped.flatMap((r) => {
    const file = own.find((f) => f.text.includes(r.title) || f.text.includes(r.id))?.path;
    if (!file) return []; // another writer's test: not this task's to correct
    return [problem(r.id, `error starting_data: "${r.title}" can never pass. ${r.message!}`, { file, book_lines: r.book_lines })];
  });
}

/** Call tests are tried on empty handlers: one that passes there proves nothing (design 7.7, step 6). */
export async function callTestsMustFail(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  // a folder of its own: the test writers of a batch are judged side by side
  const own = join(d.paths.trial, 'gate-stubs', task.id);
  const dir = join(own, 'app');
  await copyApp(d, d.paths.staging, dir);
  await rm(join(dir, 'shared/calls'), { recursive: true, force: true });
  await d.generators.seed(staged.model, dir);
  // the copy's own tests: Vitest finds nothing outside the app it runs in, and their helpers must load the empty handlers
  const run = await d.trials.runUnits({ appDir: dir, testsDir: dir, folders: ['calls'] });
  await rm(own, { recursive: true, force: true });
  if (none(run)) return PASS;
  if (ranNothing(run)) return didNotRun(run.results[0]?.message ?? 'The call tests did not run.');
  const weak = run.results.filter((r) => r.verdict === 'pass')
    .map((r) => problem(r.id, `error proves_nothing: "${r.title}" passes while no call is written. Assert on what the book line promises.`, { book_lines: r.book_lines }));
  const wrong = [...weak, ...(await neverCalled(d, task, run.results.filter((r) => r.verdict === 'fail')))];
  return wrong.length ? failWith(wrong) : PASS;
}

function asProblem(r: Result): Problem {
  return problem(r.id, `${r.title}: ${r.message ?? 'failed'}`, {
    book_lines: r.book_lines, ...(r.screen ? { screen: r.screen } : {}),
    ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}),
  });
}
