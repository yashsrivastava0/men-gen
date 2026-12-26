/** Fault records: opened, seen again, closed; tries are counted here and nowhere else (design 7.17). */
import { join } from 'node:path';
import type { FaultRecord, Problem, TaskRecord } from '../contracts/index.ts';
import { newId, writeAtomic } from '../core/index.ts';
import type { GateDeps } from './types.ts';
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
  return out;
}

/** A failed `done`: every fault gets one try, the task's failures rise by one (PLAN section 2, row 10). */
export async function charge(d: GateDeps, id: string, problems: Problem[]): Promise<string[]> {
  const task = d.state.task(id);
  const faults = await openFaults(d, problems, task.screen, { charge: true });
  for (const f of faults) task.tries[f.id] = (task.tries[f.id] ?? 0) + 1;
  task.done_failures += 1;
  await d.state.saveTask(task);
  for (const f of faults) {
    const report = d.checks.report(f, { task, tries: task.tries[f.id]!, triesMax: d.config.settings.tries.per_fault, log: [], diff: task.files.map((x) => `${x.action} ${x.path}`).join('\n'), earlier: [] });
    await writeAtomic(join(d.paths.logs, 'faults', `${f.id}.md`), report);
  }
  return faults.map((f) => f.id);
}

/** After a recorded pass: the faults this task was judged on are gone. */
export async function closeFaults(d: GateDeps, task: TaskRecord): Promise<void> {
  const screens = ownScreens(task);
  const named = new Set([...Object.keys(task.tries), ...(Array.isArray(task.brief.faults) ? (task.brief.faults as string[]) : [])]);
  for (const f of d.state.faults()) {
    if (f.status !== 'open' || f.sorted_as === 'book') continue;
    if (!named.has(f.id) && !(f.screen && screens.includes(f.screen)) && !task.files.some((x) => x.path === f.file)) continue;
    await d.state.saveFault({ ...f, status: 'fixed', last_seen: d.clock.now().toISOString() });
    d.state.emit('fault.closed', { fault: f.id }, f.screen ? { screen: f.screen } : {});
  }
}
