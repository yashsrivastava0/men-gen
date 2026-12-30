/** A test proves something only if it fails on the empty placeholder and on the shell (design 7.7, decision B9). */
import { join } from 'node:path';
import type { Problem, TaskRecord } from '../../contracts/index.ts';
import { writeAtomic } from '../../core/index.ts';
import { copyApp } from '../app-copy.ts';
import { testedScreens } from '../kinds.ts';
import { buildAndStart } from '../steps/build-batch.ts';
import type { GateDeps, Judgement, Staged } from '../types.ts';
import { PASS, didNotRun, failWith, problem } from '../types.ts';
import { compareWithBook } from './compare.ts';
import { callTestsMustFail } from './units.ts';

/** A test task passes when its tests fail where nothing works (step 6) and expect what the book says (step 7). */
export async function judgeTests(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const red = await testsMustFail(d, task, staged);
  if (red.verdict !== 'pass') return red; // the second model costs money: it is asked only about tests that can stay
  const compared = await compareWithBook(d, task, staged);
  return compared.verdict === 'pass' ? red : { ...compared, notes: red.notes };
}

async function testsMustFail(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const screens = testedScreens(task).filter((s) => s in staged.model.screens);
  const journeys = task.files.flatMap((f) => (f.path.startsWith('tests/journeys/') ? [f.path.split('/').pop()!.split('.')[0]!] : []));
  if (task.files.some((f) => f.path.startsWith('tests/calls/'))) {
    const calls = await callTestsMustFail(d, staged);
    if (calls.verdict !== 'pass') return calls;
  }
  if (!screens.length) return task.files.some((f) => f.path.startsWith('tests/calls/')) ? PASS : { ...PASS, notes: ['not run: these tests name no screen, so they were not tried on an empty one'] };
  const problems: Problem[] = [];
  for (const kind of ['placeholder', 'shell'] as const) {
    const dir = join(d.paths.trial, `gate-${kind}`, 'app');
    await copyApp(d, d.paths.staging, dir);
    for (const s of screens) {
      const source = kind === 'shell' ? d.generators.shell(staged.model, s) : d.generators.placeholder(staged.model, s, 'This screen is not built yet.');
      await writeAtomic(join(dir, 'frontend/screens', s, 'Screen.tsx'), source);
    }
    const app = await buildAndStart(d, dir, staged.model, `gate-${kind}`, screens);
    if (app.kind !== 'ok') return didNotRun(`The ${kind} of ${screens.join(', ')} could not be built, so the tests were not tried on it.`);
    try {
      const run = await d.trials.runTests(app.built.running, { appDir: dir, testsDir: d.paths.staging, screens, ...(journeys.length ? { journeys } : {}), typed: false, reruns: 0, model: staged.model });
      if (run.verdict === 'did-not-run' || !run.results.length) return didNotRun(run.console.slice(-3).join(' ') || `No test ran on the ${kind}.`);
      for (const r of run.results) {
        const more = { ...(r.screen ? { screen: r.screen } : {}), book_lines: r.book_lines };
        if (r.verdict === 'pass') problems.push(problem(r.id, `error proves_nothing: "${r.title}" passes on ${kind === 'shell' ? 'a screen where every part is drawn and nothing works' : 'an empty screen'}. Assert on what the book line promises.`, more));
        else if (r.verdict === 'did-not-run') problems.push(problem(r.id, `error state: "${r.title}" could not start: ${r.message ?? 'no reason'}. Correct its starting state.`, more));
      }
    } finally {
      await app.built.running.stop();
    }
  }
  return problems.length ? failWith(problems) : PASS;
}
