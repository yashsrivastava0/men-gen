/** The cheap half of judging one task, before anything is built: check, stubs, tests' form, the look (PLAN section 5). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Problem, TaskRecord } from '../../contracts/index.ts';
import { listFiles } from '../../core/index.ts';
import type { Baseline } from '../baseline.ts';
import { isPlaceholder, testedScreens } from '../kinds.ts';
import { tookOf } from '../text.ts';
import type { GateDeps, Judgement, Staged } from '../types.ts';
import { PASS, didNotRun, failWith, problem, problemKey } from '../types.ts';

const AREA_ROLES = new Set(['rules', 'calls', 'data', 'kit']);

export async function judgeStill(d: GateDeps, live: Baseline, task: TaskRecord, staged: Staged): Promise<Judgement> {
  const appDir = d.paths.staging;
  if (task.role === 'art-director') return judgeLook(d, staged);
  const problems: Problem[] = [];
  if (AREA_ROLES.has(task.role)) problems.push(...(await stubsLeft(d, task)));
  if (task.role === 'test-writer') {
    // a journey writer names the screens it walks through; their own tests are not its to write or to answer for
    const screens = testedScreens(task).filter((s) => d.state.leases.covers(task.lease, `tests/${s}/screen.spec.ts`));
    for (const s of screens.length ? screens : [null]) problems.push(...(await d.checks.lintTests(appDir, staged.model, s)));
  }
  const input = { appDir, task, model: staged.model, paths: task.files.map((f) => f.path) };
  let report = await d.checks.check(input);
  for (let i = 0; i < 2 && report.verdict === 'did-not-run'; i += 1) report = await d.checks.check(input);
  d.state.log({ kind: 'check', result: report.verdict, step: 'gate', task: task.id, role: task.role, ...tookOf(report) });
  // a placeholder has none of the screen's parts, so the book and unit steps say nothing about it
  const steps = report.steps.filter((s) => !(isPlaceholder(task) && (s.name === 'book' || s.name === 'unit')));
  const others = new Set(staged.tasks.filter((t) => t.id !== task.id).flatMap((t) => t.files.map((f) => f.path)));
  const own = new Set(task.files.map((f) => f.path));
  const foreign: Problem[] = [];
  for (const step of steps) for (const p of step.problems) {
    if (p.file && others.has(p.file)) continue; // judged with the task that wrote it
    if (!p.file || own.has(p.file) || AREA_ROLES.has(task.role)) problems.push(p);
    else foreign.push(p);
  }
  if (foreign.length) {
    const onLive = await live.check(task);
    problems.push(...foreign.filter((p) => !onLive.has(problemKey(p))));
  }
  if (problems.length) return failWith(problems);
  const skipped = steps.filter((s) => s.verdict === 'did-not-run');
  if (skipped.length) return didNotRun(skipped.map((s) => `${s.name}: ${s.why ?? 'did not run'}`).join('; '));
  return PASS;
}

function judgeLook(d: GateDeps, staged: Staged): Judgement {
  const found = d.models.check(staged.model).map((p) => problem(p.id, `${p.at}: ${p.why}`));
  if (found.length) return failWith(found);
  if (!d.lookProblems) return didNotRun('The contrast check is not connected to the gate.');
  const look = d.lookProblems(staged.model).map((p) => problem(p.id, `${p.at}: ${p.why}`));
  return look.length ? failWith(look) : PASS;
}

async function stubsLeft(d: GateDeps, task: TaskRecord): Promise<Problem[]> {
  const files = (await listFiles(d.paths.staging)).filter((f) => /\.tsx?$/.test(f) && d.state.leases.covers(task.lease, f));
  const out: Problem[] = [];
  for (const file of files) {
    if (d.generators.isStub(await readFile(join(d.paths.staging, file), 'utf8'))) {
      out.push(problem('STUB', 'error stub_left: this file is still the empty start. Write it.', { file }));
    }
  }
  return out;
}
