/** Checks live as it is published: a recheck after a shared change, or the whole app in phase 5 (design 4.11, 7.18). */
import { join } from 'node:path';
import type { AppModel, ChangeRecord, FaultRecord, Problem, TaskRecord, TestRun, Verdict, VerificationRecord } from '../../contracts/index.ts';
import { listFiles, newId, openTests } from '../../core/index.ts';
import type { JobResult, JobSpec } from '../decide/view.ts';
import { lastRecorded, type Parts } from '../parts.ts';
import { answer } from '../questions.ts';
import { writeReports } from './reports.ts';

/** The screens that show a placeholder now: the newest publication of the screen's own code says so. */
export function placeholderScreens(tasks: TaskRecord[], changes: ChangeRecord[]): Set<string> {
  // a change's tasks work on the change's own copy: the app has their screens only when the whole change has landed
  const landed = new Set(changes.filter((c) => c.status === 'done').map((c) => c.id));
  const newest = new Map<string, TaskRecord['status']>();
  for (const t of tasks) {
    // `past`: of a try before "try again"; what landed is the later try
    if ((t.status !== 'done' && t.status !== 'placeholder') || (t.change && (!landed.has(t.change) || t.brief.past))) continue;
    // an editor of a change names no one screen: its files say which ones it wrote
    const wrote = t.files.flatMap((f) => /^frontend\/screens\/([^/]+)\//.exec(f.path)?.[1] ?? []);
    const named = t.screen && !['tests', 'journey-tests', 'review'].includes(t.kind) ? [t.screen] : [];
    for (const screen of [...named, ...wrote]) newest.set(screen, t.status);
  }
  return new Set([...newest].flatMap(([screen, status]) => (status === 'placeholder' ? [screen] : [])));
}

export const NO_TEST = 'no test was written for it';

/** Which of these journeys cannot be tried, and why. Such a journey is listed as not run: it never counts as passed. */
export async function untriable(model: AppModel, testsDir: string, journeys: string[], empty: Set<string>): Promise<{ journey: string; why: string }[]> {
  // the runner picks a journey's spec files by its ID in their path (trial/run-tests)
  const specs = (await listFiles(join(testsDir, 'journeys'))).filter((f) => /\.(spec|test)\.tsx?$/.test(f)).map((f) => f.toLowerCase());
  return journeys.flatMap((journey) => {
    const on = model.journeys[journey]?.steps?.find((step) => empty.has(step.screen))?.screen;
    const why = on ? `it walks over ${on}, which is not built` : specs.some((f) => f.includes(journey.toLowerCase())) ? null : NO_TEST;
    return why ? [{ journey, why }] : [];
  });
}

/**
 * When no journey can be walked and some have no test, nothing may pass on it: this is the sentence for the person, naming
 * them. Otherwise null.
 */
export function noWalk(model: AppModel, journeys: string[], left: { journey: string; why: string }[]): string | null {
  const names = left.filter((x) => x.why === NO_TEST).map((x) => `“${model.journeys[x.journey]?.name ?? x.journey}”`);
  return left.length === journeys.length && names.length ? `No walk through your app was tried: no test was written for ${names.join(', ')}.` : null;
}

/**
 * The records of a journey that was not tried: one for itself and one for every line under it, so that an older pass
 * cannot speak for it. Only the journey's own record has the check 'journey'; the honest list names those.
 */
export function notTried(model: AppModel, left: { journey: string; why: string }[], known: VerificationRecord[], commit: string, at: string): VerificationRecord[] {
  return left.flatMap(({ journey, why }) => {
    const record = model.journeys[journey];
    const message = `“${record?.name ?? journey}” was not run: ${why}`;
    const lines = new Set([
      ...(record?.done_when ?? []).map((d) => (d.id.startsWith(`${journey}.`) ? d.id : `${journey}.${d.id}`)),
      ...known.map((v) => v.item).filter((item) => item.startsWith(`${journey}.`)),
    ]);
    return [journey, ...lines].map((item) => ({ item, check: item === journey ? 'journey' : 'journey-line', screen: null, verdict: 'did-not-run' as const, unsteady: false, fingerprint: '', commit, at, message }));
  });
}

/** `again`: what still fails is reopened although it was closed as unfixed, or nothing would be left to repair. */
export async function openFaults(p: Parts, problems: Problem[], screen: string | null, again = false): Promise<FaultRecord[]> {
  const { d, tasks } = p;
  const at = tasks.now();
  const opened: FaultRecord[] = [];
  for (const draft of d.checks.faultsOf(problems, screen)) {
    const known = d.state.faults().findLast((f) => f.key === draft.key);
    if (known && known.status !== 'fixed') {
      if (known.status === 'open' || again) {
        const seen = { ...known, status: 'open' as const, last_seen: at };
        await d.state.saveFault(seen);
        opened.push(seen);
      }
      continue;
    }
    const fault = { ...draft, id: newId('flt'), status: 'open' as const, attempts: known?.attempts ?? 0, first_seen: at, last_seen: at };
    await d.state.saveFault(fault);
    d.state.emit('fault.opened', { fault: fault.id, message: fault.message }, fault.screen ? { screen: fault.screen } : undefined);
    opened.push(fault);
  }
  return opened;
}

/** The gate passed this screen on what it depends on today, and nothing failed on it since. */
async function standing(p: Parts, model: AppModel, screen: string): Promise<boolean> {
  const { state, checks, paths } = p.d;
  const today = await checks.fingerprint(paths.live, model, screen);
  const known = state.verifications().filter((v) => v.screen === screen && v.fingerprint === today && !v.unsteady);
  const passed = known.findLastIndex((v) => v.check === GATE_SCREEN && v.verdict === 'pass');
  return passed >= 0 && !known.slice(passed).some((v) => v.verdict === 'fail');
}
const GATE_SCREEN = 'gate.screen'; // the row that the gate writes for a screen as a whole (gate/results.ts)

/** The marker with the job's key is written last. Without it the job runs again; a check that did not run writes none. */
export async function runVerify(p: Parts, job: JobSpec): Promise<JobResult> {
  const { d, tasks } = p;
  const { live, trial } = d.paths;
  const model = p.memory.model!;
  const commit = lastRecorded(d)!;
  const check = job.whole ? 'whole-app' : 'recheck';
  const mark = (item: string, screen: string | null, verdict: Verdict, more: Partial<VerificationRecord> = {}): VerificationRecord =>
    ({ item, check, screen, verdict, unsteady: false, fingerprint: '', commit, at: tasks.now(), ...more });
  const finish = async (verdict: Verdict, rows: VerificationRecord[] = []): Promise<JobResult> => {
    await d.state.addVerifications([...rows, mark(job.key, null, verdict)]);
    return { ok: true, ran: true, say: verdict };
  };

  // a shared change that reaches nothing a screen depends on leaves its result standing (design 7.15)
  const stands = new Set<string>();
  for (const screen of job.whole ? [] : job.screens ?? []) if (await standing(p, model, screen)) stands.add(screen);
  if (stands.size) job = { ...job, screens: job.screens!.filter((s) => !stands.has(s)) };
  const kept = [...stands].map((s) => mark(`${job.key}:${s}`, s, 'pass', { message: 'nothing it depends on has changed since it passed' }));
  if (stands.size && !job.screens!.length && !job.journeys?.length) return finish('pass', kept);

  if (job.whole) {
    const whole = await d.checks.whole(live, model);
    if (whole.verdict === 'did-not-run') return { ok: false, ran: false, say: 'The checks of the whole app could not run.' };
    if (whole.verdict === 'fail') {
      await writeReports(p, await openFaults(p, whole.steps.flatMap((s) => s.problems), null), { picture: false });
      return finish('fail');
    }
  }
  const built = await d.trials.buildWeb(live);
  if (!built.ok) { await writeReports(p, await openFaults(p, built.problems, null), { picture: false }); return finish('fail'); }
  // a placeholder has none of its screen's parts, so its tests cannot pass: they are listed as not run, never as passed
  const empty = placeholderScreens(d.state.tasks(), d.state.changes());
  const left = await untriable(model, join(live, 'tests'), job.journeys ?? [], empty);
  const asked = job.screens ?? (left.length ? Object.keys(model.screens).filter((s) => !model.removed.includes(s)) : undefined);
  const screens = asked?.filter((s) => !empty.has(s));
  const walks = job.journeys?.filter((id) => !left.some((x) => x.journey === id));
  const nothing = (empty.size > 0 || left.length > 0) && screens?.length === 0 && !walks?.length; // nothing asked for can be tried
  const running = await d.trials.serve(built.app, { mode: 'test', dataDir: join(trial, 'verify') });
  let run: TestRun;
  const found: FaultRecord[] = [];
  try {
    const problems = await d.trials.startTest(running, model, job.whole ? undefined : job.screens);
    for (const x of problems) found.push(...(await openFaults(p, [x], x.screen ?? null)));
    run = nothing ? { verdict: 'did-not-run', results: [], console: [] }
      : await d.trials.runTests(running, { appDir: live, testsDir: join(live, 'tests'), typed: true, model, ...(screens ? { screens } : {}), ...(walks ? { journeys: walks } : {}) });
  } finally {
    await running.stop();
  }
  // the marker is written although nothing ran, or the same job would be asked for ever; the verdict says what happened
  // a test skipped on purpose (a book gap, a world no starting state can make) is listed as not run; it is not a
  // run that broke, and trying again would change nothing. Same rule as the gate's.
  const broke = run.results.some((r) => r.verdict === 'did-not-run' && !/^waiting|skipped/i.test(r.message ?? '')) || !run.results.some((r) => r.verdict !== 'did-not-run');
  if (run.verdict === 'did-not-run' && !nothing && broke) return { ok: false, ran: false, say: 'The tests of the app could not run.' };
  const rows: VerificationRecord[] = [...kept];
  // these are known, named in every report and taken up in phase 5: not one more fault for a repair to start on at once
  const open = new Set(openTests(d.state.tasks(), d.state.verifications()).flatMap((o) => o.failed.map((f) => `${o.screen} ${f.id}`)));
  for (const r of run.results) {
    const guards = r.guards.length > 0;
    if (r.verdict === 'fail' && (!r.unsteady || guards) && !open.has(`${r.screen ?? ''} ${r.id}`)) {
      found.push(...(await openFaults(p, [{ check: r.id, file: r.screen ? `frontend/screens/${r.screen}/Screen.tsx` : null, line: null, symbol: r.id, message: r.message ?? r.title, book_lines: r.book_lines, ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}), ...(r.screen ? { screen: r.screen } : {}) }], r.screen)));
    }
    rows.push(mark(r.id, r.screen, r.verdict, { unsteady: r.unsteady, fingerprint: r.screen ? await d.checks.fingerprint(live, model, r.screen) : '', ...(r.message ? { message: r.message } : {}) }));
  }
  for (const screen of asked?.filter((s) => empty.has(s)) ?? []) rows.push(mark(`${check}:${screen}`, screen, 'did-not-run', { message: 'a placeholder stands here: its tests were not run' }));
  for (const { journey, why } of left) rows.push(mark(`${check}:${journey}`, null, 'did-not-run', { message: `${why}: it was not run` }));
  if (left.length) rows.push(...notTried(model, left, d.state.verifications(), commit, tasks.now()));
  await writeReports(p, found, { seen: run.console });
  for (const screen of job.whole ? [] : job.screens ?? []) {
    const mine = run.results.filter((r) => r.screen === screen);
    const verdict: Verdict = mine.some((r) => r.verdict === 'fail') ? 'fail' : mine.length && mine.every((r) => r.verdict === 'pass') ? 'pass' : 'did-not-run';
    rows.push(mark(`${job.key}:${screen}`, screen, verdict));
  }
  const unwalked = noWalk(model, job.journeys ?? [], left);
  if (unwalked) {
    // the app goes on, and every report says first that no walk proves it; this check itself never counts as passed
    d.state.log({ kind: 'decision', result: 'did-not-run', what: 'no walk through the app', why: unwalked });
  }
  // a card that an earlier check of the whole app left open asks nothing any more
  if (job.whole) for (const q of d.state.questions()) if (q.answer === null && q.id.startsWith('job:whole:')) await answer(d.state, q.id, 'Checked again', tasks.now());
  return finish(unwalked && run.verdict === 'pass' ? 'did-not-run' : run.verdict, rows);
}
