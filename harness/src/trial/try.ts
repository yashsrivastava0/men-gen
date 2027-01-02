/** The tool `try`: build this copy, open its screens, run their tests; the answer is text a worker can act on (design 5.3). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel } from '../contracts/index.ts';
import { exists } from '../core/index.ts';
import type { StartTest } from './index.ts';
import type { RunTestsOptions } from './run-tests.ts';
import type { Tried } from './tried.ts';
import { problemLines } from './session.ts';
import type { Trials } from './session.ts';
import type { RunningApp, TestRun, TrialService, Verdict } from './types.ts';

/** One rerun is enough to call a test unsteady while a worker waits; the gate uses the full number of the settings. */
const RERUNS = 1;

const UNTESTED = 'no test of this screen was written, and none is yours to write. See it with look, light, dark and with large text, and call done once check passes';

export function createTry(trials: Trials, startTest: StartTest, runTests: (r: RunningApp, o: RunTestsOptions) => Promise<TestRun>, isStub: (source: string) => boolean = () => false, tried?: Tried): TrialService['try'] {
  return (o) => trials.withApp<{ verdict: Verdict; run: TestRun | null; text: string }>('try', o, async (running, app) => {
    const screens = [...new Set([...(o.task.screen ? [o.task.screen] : []), ...o.task.screens])];
    const gallery = o.task.kind === 'kit' || o.task.area === 'look' ? ['/__kit'] : [];
    const opened = await startTest(running, o.model, gallery.length ? [...gallery, ...screens] : screens.length ? screens : undefined);
    const names = o.task.brief['journeys'];
    const journeys = o.task.kind === 'journey-tests' ? (Array.isArray(names) ? names.map(String) : Object.keys(o.model.journeys)) : undefined;
    // a worker on shared parts has no screen of its own: the finished ones are its proof. The tests of a stand-in fail whatever it does, and slowly
    const proof = screens.length || journeys || o.tests === 'none' ? screens : await finished(app.dir, o.model, isStub);
    // nobody could write its tests and starting states: a worker told to write them may not, and tried fourteen times
    const untested = ['screen', 'example'].includes(o.task.role) && !!o.task.screen && !(await exists(join(o.testsDir, 'tests', o.task.screen)));
    const nothing = o.tests !== 'none' && ((!proof.length && !journeys) || untested);
    const keep = o.tests === 'none' || !screens.length || o.only?.length ? undefined : await tried?.watch(app, o.testsDir, screens);
    const run = o.tests === 'none' || nothing ? null : await runTests(running, {
      appDir: app.dir, testsDir: o.testsDir, typed: !journeys, model: o.model, reruns: RERUNS,
      // with every screen finished all tests run, the journeys too
      ...(journeys ? { screens: [], journeys } : screens.length || proof.length < Object.keys(o.model.screens).length - o.model.removed.length ? { screens: proof } : {}),
      ...(o.only?.length ? { only: o.only } : {}), ...(o.signal ? { signal: o.signal } : {}),
    });
    if (run && !opened.length) await keep?.(run);
    const silent = opened.some((p) => p.message.startsWith('did-not-run'));
    const failed = opened.some((p) => !p.message.startsWith('did-not-run')) || run?.verdict === 'fail';
    const verdict: Verdict = failed ? 'fail' : silent || run?.verdict === 'did-not-run' ? 'did-not-run' : 'pass';
    trials.logs.add(o.task.id, 'console', [...problemLines(opened), ...(run?.console ?? [])]);
    return { verdict, run, text: textOf(verdict, problemLines(opened), run, untested ? UNTESTED : nothing ? 'no screen is finished yet, so there are no tests to run' : undefined) };
  }, (text) => ({ verdict: text.startsWith('try: fail') ? 'fail' : 'did-not-run', run: null, text }));
}

/** The screens of this copy that somebody has built. */
async function finished(dir: string, model: AppModel, isStub: (source: string) => boolean): Promise<string[]> {
  const ids = Object.keys(model.screens).filter((id) => !model.removed.includes(id)).sort();
  const real = await Promise.all(ids.map((id) => readFile(join(dir, 'frontend/screens', id, 'Screen.tsx'), 'utf8').then((text) => !isStub(text), () => true)));
  return ids.filter((_, i) => real[i]);
}

export function textOf(verdict: Verdict, opened: string[], run: TestRun | null, none = 'no tests asked for'): string {
  const results = run?.results ?? [];
  const count = (v: Verdict) => results.filter((r) => r.verdict === v && !r.unsteady).length;
  const unsteady = results.filter((r) => r.unsteady);
  const order = (a: { id: string; title: string }, b: { id: string; title: string }) => `${a.id} ${a.title}`.localeCompare(`${b.id} ${b.title}`, 'en', { numeric: true });
  const parts = [`${count('pass')} passed`, `${count('fail')} failed`, ...(unsteady.length ? [`${unsteady.length} unsteady`] : []), ...(count('did-not-run') ? [`${count('did-not-run')} did not run`] : [])];
  const lines = [`try: ${verdict}  build ok, ${run ? `${results.length} tests: ${parts.join(', ')}` : none}`, ...opened.map((l) => `OPEN ${l}`)];
  // one cause is said once, with every test that met it: thirty lines on a page that is not there read as thirty faults
  const causes = new Map<string, typeof results>();
  for (const r of results.filter((x) => x.verdict !== 'pass').sort(order)) {
    const said = [...(r.expected ?? r.got ? [`  expected ${r.expected ?? 'something else'}, got ${r.got ?? 'nothing'}`] : []), ...(r.message ? [`  ${r.message}`] : [])].join('\n');
    const key = `${r.unsteady ? 'UNSTEADY' : r.verdict === 'fail' ? 'FAIL' : 'DID-NOT-RUN'}\n${said || r.id}`;
    causes.set(key, [...(causes.get(key) ?? []), r]);
  }
  for (const [key, met] of [...causes].slice(0, 40)) {
    const [word, ...said] = key.split('\n');
    lines.push(...met.map((r) => `${word} ${r.id} "${r.title}"${r.book_lines.length ? ` (${r.book_lines.join(', ')})` : ''}`));
    if (met.length > 1) lines.push(`  all ${met.length} for the same reason:`);
    lines.push(...said.filter((l) => l.startsWith('  ')));
  }
  lines.push(...(run?.console.length ? run.console.slice(0, 10).map((c) => `console: ${c}`) : ['console: none']));
  return lines.join('\n');
}
