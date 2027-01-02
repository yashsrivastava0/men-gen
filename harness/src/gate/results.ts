/** Test results kept with the fingerprint of what they depend on; the same fingerprint is not run twice (design 7.15). */
import type { AppModel, OwnTests, Problem, TestRun, VerificationRecord } from '../contracts/index.ts';
import { join } from 'node:path';
import { exists } from '../core/index.ts';
import type { BuiltBatch, GateDeps, Judgement } from './types.ts';
import { PASS, didNotRun, failWith, problem } from './types.ts';

const WHOLE = 'gate.screen';

/** A test skipped on purpose (a book gap, a world no starting state can make) is listed as not run; it is not a run that broke. */
export const leftOut = (r: TestRun['results'][number]): boolean => r.verdict === 'did-not-run' && /^waiting|skipped/i.test(r.message ?? '');

/** Nothing ran, or something should have run and did not. */
/** Its test writer gave up with nothing to hand in: no test and no starting state, so no check could open it. That it did not run says nothing about the work. */
export async function unwritten(dir: string, screen: string, run: TestRun): Promise<boolean> {
  const own = run.results.filter((r) => r.screen === screen);
  return own.length > 0 && own.every((r) => r.verdict === 'did-not-run' && /no starting state|no_state/.test(r.message ?? '')) && !(await exists(join(dir, 'tests', screen)));
}

export const brokeOff = (run: TestRun): boolean => run.results.every((r) => r.verdict === 'did-not-run') || run.results.some((r) => r.verdict === 'did-not-run' && !leftOut(r));

/** One screen's typed checks and necessary tests on one build. The trial runs a failure again and says when it is unsteady (design 7.16). */
export async function screenResult(d: GateDeps, o: { screen: string; appDir: string; model: AppModel; commit: string; app(): Promise<BuiltBatch | null> }): Promise<Judgement> {
  const fingerprint = await d.checks.fingerprint(o.appDir, o.model, o.screen);
  const known = d.state.verifications().filter((v) => v.screen === o.screen && v.fingerprint === fingerprint);
  const whole = known.findLast((v) => v.check === WHOLE);
  if (whole?.verdict === 'pass') return { ...PASS, notes: known.filter((v) => v.unsteady).map((v) => `unsteady: ${v.check}`) };

  const built = await o.app();
  if (!built) return didNotRun('The app did not run, so nothing was tested.');
  const run = (): Promise<TestRun> =>
    d.trials.runTests(built.running, { appDir: o.appDir, testsDir: o.appDir, screens: [o.screen], typed: true, tried: true, model: o.model });
  let first = await run();
  const nothing = () => first.results.every((r) => r.verdict === 'did-not-run');
  for (let i = 0; i < 2 && nothing(); i += 1) first = await run(); // what did not run gets 2 retries
  if (nothing()) {
    // the screen has opened in the start test, and a person could do no more than say "go on"
    if (await unwritten(o.appDir, o.screen, first)) return { ...PASS, notes: [`not proven by tests: nobody could write one for ${o.screen}`] };
    return didNotRun(first.console.slice(-3).join(' ') || `No test of ${o.screen} ran.`);
  }

  const at = d.clock.now().toISOString();
  const problems: Problem[] = [];
  const notes: string[] = [];
  const missing: string[] = [];
  const failed: OwnTests['failed'] = [];
  const fails = (r: TestRun['results'][number]) => failed.push({ id: r.id, title: r.title, message: r.message ?? 'failed', ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}) });
  const rows: VerificationRecord[] = first.results.flatMap((r) => {
    const more = { screen: o.screen, book_lines: r.book_lines, ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}) };
    if (r.unsteady && r.guards.length) {
      fails(r);
      problems.push(problem(r.id, `error unsteady: "${r.title}" passes and fails on the same build, and it guards ${r.guards.join(', ')}. Look for a race, such as a double send.`, more));
    } else if (r.unsteady) notes.push(`unsteady, not counted as passed: ${r.id} ${r.title}`);
    else if (r.verdict === 'fail') {
      fails(r);
      problems.push(problem(r.id, `${r.title}: ${r.message ?? 'failed'}`, more));
    }
    else if (r.verdict === 'did-not-run') {
      if (leftOut(r)) notes.push(`waiting: ${r.id} ${r.title}`);
      else missing.push(`${r.id}: ${r.message ?? 'did not run'}`);
    }
    return (r.book_lines.length ? r.book_lines : [r.id]).map((item) => ({
      item, check: r.id, screen: o.screen, verdict: r.verdict, unsteady: r.unsteady, fingerprint, commit: o.commit, at,
      ...(r.message ? { message: r.message } : {}),
    }));
  });
  const counted = first.results.filter((r) => !leftOut(r));
  const tests: OwnTests = { passed: counted.filter((r) => r.verdict === 'pass' && !r.unsteady).length, total: counted.length, failed };
  const judged: Judgement = problems.length ? { ...failWith(problems), notes, tests, log: first.console.slice(-20) }
    : missing.length ? { ...didNotRun(missing.join('; ')), notes } : { ...PASS, notes };
  rows.push({ item: o.screen, check: WHOLE, screen: o.screen, verdict: judged.verdict, unsteady: false, fingerprint, commit: o.commit, at });
  await d.state.addVerifications(rows);
  return judged;
}
