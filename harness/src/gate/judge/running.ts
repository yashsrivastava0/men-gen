/** The half of judging that needs the built app: screens, everything a shared change can reach, tests that must fail. */
import type { Problem, TaskRecord } from '../../contracts/index.ts';
import { openTests } from '../../core/index.ts';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Baseline } from '../baseline.ts';
import { isPlaceholder, isSharedChange, ownScreens } from '../kinds.ts';
import { brokeOff, screenResult, unwritten } from '../results.ts';
import type { BuiltBatch, GateDeps, Judgement, Staged } from '../types.ts';
import { PASS, didNotRun, failWith, problem } from '../types.ts';
import { judgeTests } from './red-first.ts';
import { judgeUnits } from './units.ts';

export async function judgeRunning(d: GateDeps, live: Baseline, task: TaskRecord, staged: Staged, built: BuiltBatch): Promise<Judgement> {
  if (isPlaceholder(task) || task.role === 'art-director') return PASS;
  if (task.role === 'test-writer') return judgeTests(d, task, staged);
  if (task.role === 'backend') return bothStores(d, live, task, staged, built);
  if (task.role === 'kit') { // every state of every component draws in the gallery with a clean console
    const problems = await d.trials.startTest(built.running, staged.model, ['/__kit']);
    return problems.length ? failWith(problems) : PASS;
  }
  const units = isSharedChange(task) || task.role === 'editor' ? [await judgeUnits(d, live, task)] : [];
  const own = ownScreens(task);
  const reach = isSharedChange(task) || task.role === 'editor' ? reachable(d, task, staged).filter((s) => !own.includes(s)) : [];
  const one = (screen: string) => screenResult(d, { screen, appDir: d.paths.staging, model: staged.model, commit: staged.commit, app: async () => built });
  const [mine, others] = await Promise.all([Promise.all(own.map(one)), Promise.all(reach.map(async (s) => withoutLive(live, s, await one(s))))]);
  const all = together([...units, ...mine, ...others]);
  return ownTestsOnly(task) && !units.length && !others.length && mine[0]?.tests ? asItIs(task, { ...all, tests: mine[0].tests }) : all;
}

/** A screen task outside a change: what stands in its way may be its own tests alone. */
const ownTestsOnly = (t: TaskRecord): boolean => ['screen', 'example'].includes(t.role) && t.change === null;

/** The last resort of a screen (conductor/own-tests.ts): it opens, and more than half of its own tests pass. The others stay open. */
function asItIs(task: TaskRecord, j: Judgement): Judgement {
  if (!task.brief.as_is || j.verdict !== 'fail' || !j.tests || j.tests.passed * 2 <= j.tests.total) return j;
  return { ...PASS, tests: j.tests, notes: [...j.notes, ...j.tests.failed.map((f) => `still open, not counted as passed: ${f.id} ${f.title}`)] };
}

/** Built screens the change can reach through the uses index; every built screen when the index does not know the file. */
export function reachable(d: GateDeps, task: TaskRecord, staged: Staged): string[] {
  const built = new Set(d.state.tasks().filter((t) => t.status === 'done').flatMap(ownScreens));
  const uses = Object.values(d.models.uses(staged.model));
  const found = new Set<string>();
  for (const { path } of task.files) {
    const hits = uses.filter((u) => u.files.includes(path));
    for (const s of hits.length ? hits.flatMap((u) => u.screens) : [...built]) found.add(s);
  }
  if (task.model_ops.length) for (const s of built) found.add(s); // an unchanged fingerprint is reused, so this costs little
  return [...found].filter((s) => built.has(s) && s in staged.model.screens);
}

async function withoutLive(live: Baseline, screen: string, now: Judgement): Promise<Judgement> {
  if (now.verdict !== 'fail') return now;
  const before = await live.screen(screen);
  const known = new Set(before.problems.map((p) => p.check));
  const fresh = now.problems.filter((p) => !known.has(p.check));
  return fresh.length ? { ...now, problems: fresh } : { ...PASS, notes: [...now.notes, `${screen} fails on the published app too`] };
}

/**
 * The screens a backend task can touch (S11): handlers of one area change what the screens that call that area do.
 * Work that is no call area (the tables, the join) or that wrote outside its area's folder can touch them all.
 * Null: there are finished screens and none of them calls this area, so there is nothing to try.
 */
function reTested(d: GateDeps, task: TaskRecord, staged: Staged): string[] | null {
  const built = [...new Set(d.state.tasks().filter((t) => t.status === 'done').flatMap(ownScreens))].filter((s) => s in staged.model.screens);
  const calls = Object.keys(staged.model.calls).filter((name) => staged.model.calls[name]!.area === task.area);
  if (!built.length || !calls.length || task.files.some((f) => !f.path.startsWith(`backend/${task.area}/`))) return built;
  const uses = d.models.uses(staged.model);
  const near = new Set(calls.flatMap((name) => uses[name]?.screens ?? []));
  const touched = built.filter((s) => near.has(s));
  return touched.length ? touched : null;
}

/**
 * The app must open and its screens pass on the database as they do in memory. Nothing under backend/ is read by the memory
 * store, so there a pass on an unchanged screen stands, as everywhere in the gate.
 */
async function bothStores(d: GateDeps, live: Baseline, task: TaskRecord, staged: Staged, built: BuiltBatch): Promise<Judgement> {
  const dataDir = join(d.paths.trial, 'gate-pg', 'data');
  await rm(dataDir, { recursive: true, force: true }); // an old one refuses a migration that was written anew since
  const pg = await d.trials.serve(built.app, { mode: 'test', dataDir, store: 'pg' });
  try {
    const screens = reTested(d, task, staged);
    const out: Judgement[] = [];
    // with no screen to try, the database server has still started, so the tables and handlers load
    if (screens && !screens.length) out.push({ ...PASS, notes: ['not run: no screen is finished yet, so none was tried on the database'] });
    if (screens?.length) {
      // what failed when the screen was published with it is no fault of the database, and is known
      const open = new Set(openTests(d.state.tasks(), d.state.verifications()).flatMap((o) => o.failed.map((f) => `${o.screen} ${f.id}`)));
      const fresh = (screen: string | null | undefined, id: string) => !open.has(`${screen ?? ''} ${id}`);
      const memory = await Promise.all(screens.map((screen) => screenResult(d, { screen, appDir: d.paths.staging, model: staged.model, commit: staged.commit, app: async () => built })));
      out.push(...memory.map((j, i) => {
        const problems = j.problems.filter((p) => fresh(screens[i], p.check)).map((p) => ({ ...p, message: `on the memory store: ${p.message}` }));
        return j.verdict === 'fail' && !problems.length ? { ...PASS, notes: j.notes } : { ...j, problems };
      }));
      const run = await d.trials.runTests(pg, { appDir: d.paths.staging, testsDir: d.paths.staging, screens, typed: true, model: staged.model });
      const bad: Problem[] = run.results.filter((r) => r.verdict === 'fail' && fresh(r.screen, r.id)).map((r) => problem(r.id, `on the pg store: ${r.title}: ${r.message ?? 'failed'}`, r.screen ? { screen: r.screen } : {}));
      const silent = await Promise.all(screens.map((screen) => unwritten(d.paths.staging, screen, run)));
      const results = run.results.filter((r) => !screens.some((screen, i) => silent[i] && r.screen === screen));
      if (results.length && brokeOff({ ...run, results })) out.push(didNotRun('The tests did not run on the pg store.'));
      if (bad.length) out.push({ ...failWith(bad), log: run.console.slice(-20) });
    }
    return together([await judgeUnits(d, live, task), ...out]);
  } finally {
    await pg.stop();
  }
}

function together(parts: Judgement[]): Judgement {
  const problems = parts.flatMap((p) => p.problems);
  const notes = parts.flatMap((p) => p.notes);
  if (problems.length) return { ...failWith(problems), notes, log: parts.flatMap((p) => p.log ?? []).slice(-20) };
  const skipped = parts.filter((p) => p.verdict === 'did-not-run');
  return skipped.length ? { ...didNotRun(skipped.map((p) => p.why).join('; ')), notes } : { ...PASS, notes };
}
