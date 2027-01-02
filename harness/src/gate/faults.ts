/** Fault records: opened, seen again, closed; tries are counted here and nowhere else (design 7.17). */
import { join } from 'node:path';
import type { FaultRecord, Problem, TaskRecord } from '../contracts/index.ts';
import { addTry, appLogLines, earlierTries, leftOpen, newId, openWords, writeAtomic } from '../core/index.ts';
import type { GateDeps, Judgement } from './types.ts';
import { problem } from './types.ts';
import { ownScreens } from './kinds.ts';

/** Opens or sees again. `charge` counts one attempt for each fault. */
export async function openFaults(d: GateDeps, problems: Problem[], screen: string | null, o: { charge: boolean; shared?: boolean }): Promise<FaultRecord[]> {
  const now = d.clock.now().toISOString();
  const out: FaultRecord[] = [];
  for (const draft of d.checks.faultsOf(problems, screen)) {
    if (out.some((f) => f.key === draft.key)) continue;
    const known = d.state.faults().findLast((f) => f.key === draft.key && f.status !== 'dropped');
    const isNew = !known || known.status !== 'open';
    const fault: FaultRecord = {
      ...draft, id: known?.id ?? newId('flt'), status: 'open', attempts: (known?.attempts ?? 0) + (o.charge ? 1 : 0),
      sorted_as: o.shared ? 'shared' : known && known.sorted_as !== 'unsorted' ? known.sorted_as : draft.sorted_as,
      first_seen: known?.first_seen ?? now, last_seen: now,
    };
    await d.state.saveFault(fault);
    if (isNew) d.state.emit('fault.opened', { fault: fault.id, check: fault.check, message: fault.message }, fault.screen ? { screen: fault.screen } : {});
    out.push(fault);
  }
  if (!o.charge) for (const f of out) await writeReport(d, f, { task: null });
  return out;
}

const changed = (task: TaskRecord | null): string => (task?.files ?? []).map((x) => `${x.action} ${x.path}`).join('\n');

/** `logs/faults/<id>.md`: the fixer starts here (design 7.17). */
async function writeReport(d: GateDeps, f: FaultRecord, o: { task: TaskRecord | null; seen?: string[]; shot?: string }): Promise<void> {
  const report = d.checks.report(f, {
    task: o.task, tries: o.task?.tries[f.id] ?? 0, triesMax: d.config.settings.tries.per_fault,
    log: [...(o.seen ?? []), ...(await appLogLines(d.paths.logs, f.screen))].slice(-20), diff: changed(o.task),
    earlier: await earlierTries(d.paths.logs, f.id), ...(o.shot ? { shot: o.shot } : {}),
  });
  await writeAtomic(join(d.paths.logs, 'faults', `${f.id}.md`), report);
}

/** A picture of the screen as this task left it, under the fault's name; none when no browser can take one. */
async function picture(d: GateDeps, task: TaskRecord, screen: string, fault: string): Promise<string | undefined> {
  if (!task.copy) return undefined;
  try {
    const seen = await d.trials.look({ task, model: await d.models.load(task.copy), testsDir: d.paths.live, appDir: task.copy, screen, device: 'web-small', signal: AbortSignal.timeout(90_000) });
    if (!seen.picture) return undefined;
    await writeAtomic(join(d.paths.shots, screen, `${fault}.png`), Buffer.from(seen.picture.base64, 'base64'));
    return `shots/${screen}/${fault}.png`;
  } catch {
    return undefined;
  }
}

/** A failed `done`: every fault gets one try, the task's failures rise by one (PLAN section 2, row 10). `seen`: the app ran. */
export async function charge(d: GateDeps, id: string, problems: Problem[], seen?: string[]): Promise<string[]> {
  const task = d.state.task(id);
  const faults = await openFaults(d, problems, task.screen, { charge: true });
  for (const f of faults) task.tries[f.id] = (task.tries[f.id] ?? 0) + 1;
  task.done_failures += 1;
  await d.state.saveTask(task);
  const pictures = new Map<string, string | undefined>();
  for (const f of faults) {
    if (seen && f.screen && !pictures.has(f.screen)) pictures.set(f.screen, await picture(d, task, f.screen, f.id));
    const shot = f.screen ? pictures.get(f.screen) : undefined;
    await writeReport(d, f, { task, ...(seen ? { seen } : {}), ...(shot ? { shot } : {}) });
    await addTry(d.paths.logs, f.id, `changed ${changed(task).replaceAll('\n', ', ') || 'nothing'}; ${f.got ? `got ${f.got}` : f.message}`);
  }
  return faults.map((f) => f.id);
}

/** Just before a screen goes in with tests of its own that fail: they are written down with it. A later clean pass takes them off. */
export async function leaveOpen(d: GateDeps, id: string, j: Judgement): Promise<void> {
  const task = d.state.task(id);
  if (!j.tests?.failed.length) {
    if (task.brief.open_tests) await d.state.saveTask({ ...task, brief: { ...task.brief, open_tests: undefined } });
    return;
  }
  const faults = await openFaults(d, j.tests.failed.map((f) => problem(f.id, `${f.title}: ${f.message}`, { screen: task.screen!, ...(f.expected ? { expected: f.expected } : {}), ...(f.got ? { got: f.got } : {}) })), task.screen, { charge: false });
  const say = `${openWords({ title: task.title, total: j.tests.total, failed: j.tests.failed })}.`;
  await d.state.saveTask({
    ...task, brief: { ...task.brief, open_tests: { ...j.tests, faults: faults.map((f) => f.id) } },
    outcome: { kind: 'done', say, notes: task.outcome?.notes ?? null, commit: null },
  });
  d.state.log({ kind: 'decision', result: 'fail', what: 'published with tests of its own that fail', task: id, screen: task.screen, passed: j.tests.passed, tests: j.tests.total, open: j.tests.failed.map((f) => f.id) });
}

/** After a recorded pass: the faults this task was judged on are gone, but for those it was published with. */
export async function closeFaults(d: GateDeps, task: TaskRecord): Promise<void> {
  const screens = ownScreens(task);
  const named = new Set([...Object.keys(task.tries), ...(Array.isArray(task.brief.faults) ? (task.brief.faults as string[]) : [])]);
  const stay = new Set(leftOpen(task)?.faults ?? []);
  const before = new Set(d.state.tasks().flatMap((t) => leftOpen(t)?.faults ?? []));
  for (const f of d.state.faults()) {
    if (stay.has(f.id)) {
      // not `open`: a repair would start at once, and this one waits until the rest stands (phase 5)
      if (f.status === 'open') await d.state.saveFault({ ...f, status: 'unfixed' });
      continue;
    }
    if ((f.status !== 'open' && !(f.status === 'unfixed' && before.has(f.id))) || f.sorted_as === 'book') continue;
    if (!named.has(f.id) && !(f.screen && screens.includes(f.screen)) && !task.files.some((x) => x.path === f.file)) continue;
    await d.state.saveFault({ ...f, status: 'fixed', last_seen: d.clock.now().toISOString() });
    d.state.emit('fault.closed', { fault: f.id }, f.screen ? { screen: f.screen } : {});
  }
}
