/** Checks live as it is published: a recheck after a shared change, or the whole app in phase 5 (design 4.11, 7.18). */
import { join } from 'node:path';
import type { FaultRecord, Problem, TestRun, Verdict, VerificationRecord } from '../../contracts/index.ts';
import { newId } from '../../core/index.ts';
import type { JobResult, JobSpec } from '../decide/view.ts';
import { lastRecorded, type Parts } from '../parts.ts';
import { writeReports } from './reports.ts';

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
  const empty = new Set(d.state.tasks().flatMap((t) => (t.status === 'placeholder' && t.screen ? [t.screen] : [])));
  const asked = job.screens ?? (empty.size && job.journeys ? Object.keys(model.screens).filter((s) => !model.removed.includes(s)) : undefined);
  const screens = asked?.filter((s) => !empty.has(s));
  const walks = job.journeys?.filter((id) => !model.journeys[id]?.steps.some((step) => empty.has(step.screen)));
  const nothing = empty.size > 0 && screens?.length === 0 && !walks?.length; // every one asked for stands on a placeholder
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
  const rows: VerificationRecord[] = [];
  for (const r of run.results) {
    const guards = r.guards.length > 0;
    if (r.verdict === 'fail' && (!r.unsteady || guards)) {
      found.push(...(await openFaults(p, [{ check: r.id, file: r.screen ? `frontend/screens/${r.screen}/Screen.tsx` : null, line: null, symbol: r.id, message: r.message ?? r.title, book_lines: r.book_lines, ...(r.expected ? { expected: r.expected } : {}), ...(r.got ? { got: r.got } : {}), ...(r.screen ? { screen: r.screen } : {}) }], r.screen)));
    }
    rows.push(mark(r.id, r.screen, r.verdict, { unsteady: r.unsteady, fingerprint: r.screen ? await d.checks.fingerprint(live, model, r.screen) : '', ...(r.message ? { message: r.message } : {}) }));
  }
  for (const screen of asked?.filter((s) => empty.has(s)) ?? []) rows.push(mark(`${check}:${screen}`, screen, 'did-not-run', { message: 'a placeholder stands here: its tests were not run' }));
  for (const id of job.journeys?.filter((j) => !walks!.includes(j)) ?? []) rows.push(mark(`${check}:${id}`, null, 'did-not-run', { message: 'it walks over a placeholder: it was not run' }));
  await writeReports(p, found, { seen: run.console });
  for (const screen of job.whole ? [] : job.screens ?? []) {
    const mine = run.results.filter((r) => r.screen === screen);
    const verdict: Verdict = mine.some((r) => r.verdict === 'fail') ? 'fail' : mine.length && mine.every((r) => r.verdict === 'pass') ? 'pass' : 'did-not-run';
    rows.push(mark(`${job.key}:${screen}`, screen, verdict));
  }
  return finish(run.verdict, rows);
}
