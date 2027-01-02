/** A test proves something only if it fails on the empty placeholder and on the shell (design 7.7, decision B9). */
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Problem, TaskRecord } from '../../contracts/index.ts';
import { listFiles, workKey } from '../../core/index.ts';
import { testedScreens } from '../kinds.ts';
import { buildAndStart } from '../steps/build-batch.ts';
import type { GateDeps, Judgement, Staged } from '../types.ts';
import { PASS, didNotRun, failWith, problem } from '../types.ts';
import { compareWithBook } from './compare.ts';
import { EMPTY_KINDS, layEmptyApp } from './empty-apps.ts';
import { callTestsMustFail } from './units.ts';

/** `tests/journeys/<name>/…` or `tests/journeys/<name>.spec.ts`: the folder names the journey, not the file in it. */
const journeyNames = (task: TaskRecord): string[] =>
  [...new Set(task.files.flatMap((f) => (f.path.startsWith('tests/journeys/') ? [f.path.split('/')[2]!.split('.')[0]!] : [])))];

const passed = new WeakMap<GateDeps, Map<string, Judgement>>();

/** A test task passes when its tests fail where nothing works (step 6) and expect what the book says (step 7). */
export async function judgeTests(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const gone = await testsGone(d, task);
  if (gone.length) return failWith(gone);
  // a batch that loses one of its tasks is judged again: the same tests on the same app had their answer a minute ago
  const key = `${task.id} ${workKey(task)} ${await d.workspace.head(d.paths.live)}`;
  const known = passed.get(d)?.get(key);
  if (known) return known;
  const answer = await judged(d, task, staged);
  if (answer.verdict === 'pass') passed.set(d, (passed.get(d) ?? new Map<string, Judgement>()).set(key, answer));
  return answer;
}

async function judged(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const red = await testsMustFail(d, task, staged);
  if (red.verdict !== 'pass') return red; // the second model costs money: it is asked only about tests that can stay
  const compared = await compareWithBook(d, task, staged);
  return compared.verdict === 'pass' ? red : { ...compared, notes: red.notes };
}

const TITLE_LINES = /\btest(?:\.\w+)*\(\s*(['"`])(.*?)\1/gs;
const LINE = /\b(?:SCR|FLW|RUL|OP|T)-[A-Z]?\d+(?:\.[\w-]+)*/g;
const linesOf = (text: string): string[] => [...text.matchAll(TITLE_LINES)].flatMap((m) => m[2]!.match(LINE) ?? []);

/** Who judges a disputed test may correct it, never take it away: then nothing would prove its line any more. */
async function testsGone(d: GateDeps, task: TaskRecord): Promise<Problem[]> {
  if (task.brief.dispute === undefined) return [];
  const own = task.files.filter((f) => /^tests\/(?!generated\/).*\.(test|spec)\.tsx?$/.test(f.path));
  const read = async (root: string): Promise<{ path: string; lines: string[] }[]> =>
    Promise.all(own.map(async (f) => ({ path: f.path, lines: linesOf(await readFile(join(root, f.path), 'utf8').catch(() => '')) })));
  const now = new Set((await read(d.paths.staging)).flatMap((f) => f.lines));
  return (await read(d.paths.live)).flatMap((f) => [...new Set(f.lines)].filter((l) => !now.has(l))
    .map((l) => problem(l, `error test_gone: ${f.path} had a test for ${l} and has none now. Correct a wrong test, never take it out.`, { file: f.path, book_lines: [l] })));
}

async function testsMustFail(d: GateDeps, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const screens = testedScreens(task).filter((s) => s in staged.model.screens);
  const journeys = journeyNames(task);
  if (task.files.some((f) => f.path.startsWith('tests/calls/'))) {
    const calls = await callTestsMustFail(d, task, staged);
    if (calls.verdict !== 'pass') return calls;
  }
  if (!screens.length) return task.files.some((f) => f.path.startsWith('tests/calls/')) ? PASS : { ...PASS, notes: ['not run: these tests name no screen, so they were not tried on an empty one'] };
  // a journey's writer is judged on the journey: the tests of its screens were tried when they were written, and are not its to change
  const mine = journeys.length ? screens.filter((s) => task.files.some((f) => f.path.startsWith(`tests/${s}/`))) : screens;
  // a screen with no written test has nothing to try here: the checks made by code cover it (they are not run red-first)
  const written = await Promise.all(mine.map(async (s) => (await listFiles(join(d.paths.staging, 'tests', s)).catch(() => [])).some((f) => !f.startsWith('states/') && f !== 'typed.spec.ts')));
  const tried = mine.filter((_, i) => written[i]);
  if (!tried.length && !journeys.length) return { ...PASS, notes: [`not run: no written test for ${screens.join(', ')}; the checks made by code cover them`] };
  // side by side: a test that fails here mostly waits for something that never comes, and that costs no machine
  const answers = await Promise.all(EMPTY_KINDS.map(async (kind): Promise<Judgement> => {
    const problems: Problem[] = [];
    const slot = join(`gate-${kind}`, task.id); // the test writers of a batch are judged side by side
    const dir = join(d.paths.trial, slot, 'app');
    await layEmptyApp(d, { from: d.paths.staging, to: dir, model: staged.model, kind, tested: screens });
    // nothing of the whole check is used here, and it costs minutes for each writer of the batch
    const app = await buildAndStart(d, dir, staged.model, slot, screens, false);
    if (app.kind !== 'ok') return didNotRun(`The ${kind} of ${screens.join(', ')} could not be built, so the tests were not tried on it.`);
    try {
      const run = await d.trials.runTests(app.built.running, { appDir: dir, testsDir: d.paths.staging, screens: tried, ...(journeys.length ? { journeys } : {}), typed: false, reruns: 0, quick: true, model: staged.model });
      if (run.verdict === 'did-not-run' || !run.results.length) return didNotRun(run.console.slice(-3).join(' ') || `No test ran on the ${kind}.`);
      for (const r of run.results) {
        const more = { ...(r.screen ? { screen: r.screen } : {}), book_lines: r.book_lines };
        if (r.verdict === 'pass') problems.push(problem(r.id, `error proves_nothing: "${r.title}" passes on ${kind === 'shell' ? 'a screen where every part is drawn and nothing works: a part being there proves nothing by itself. Assert what a touch changes (hidden before it, visible after), what is saved, or what was sent. A test of a loading, error or empty world also asserts that the parts of the everyday world are not there (toHaveCount(0))' : 'an empty screen. Assert on what the book line promises'}.`, more));
        else if (r.verdict === 'did-not-run') problems.push(problem(r.id, `error state: "${r.title}" could not start: ${r.message ?? 'no reason'}. Correct its starting state.`, more));
      }
    } finally {
      await app.built.running.stop();
      await rm(join(d.paths.trial, slot), { recursive: true, force: true });
    }
    return problems.length ? failWith(problems) : PASS;
  }));
  const unsure = answers.find((a) => a.verdict === 'did-not-run');
  return unsure ?? (answers.some((a) => a.verdict === 'fail') ? failWith(answers.flatMap((a) => a.problems)) : PASS);
}
