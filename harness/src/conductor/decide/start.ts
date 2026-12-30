/** Which waiting tasks may start now (design 4.5, step 2 and 3). Each rule is one named function. Pure. */
import type { JobName, TaskRecord } from '../../contracts/index.ts';
import { contains } from '../../core/index.ts';
import { dependencies, inOrder } from './priority.ts';
import { jobFor } from './retry.ts';
import { isOpen, type Action, type View } from './view.ts';

export const takesSeat = (t: { role: string }): boolean => t.role !== 'shared-fixer' && t.role !== 'editor';
export const overlap = (a: string[], b: string[]): boolean => a.some((x) => b.some((y) => contains(x, y) || contains(y, x)));

export function leaseFree(v: View, t: TaskRecord): boolean {
  return !v.tasks.some((o) => o.id !== t.id && o.holds_lease && overlap(o.lease, t.lease));
}

export const dependenciesMet = (v: View, t: TaskRecord): boolean =>
  dependencies(v, t).every((d) => d.status === 'done' || d.status === 'placeholder');

export function laneFree(v: View, t: TaskRecord): boolean {
  if (t.kind !== 'screen' && t.kind !== 'example') return true;
  const open = v.tasks.filter((o) => (o.kind === 'screen' || o.kind === 'example') && o.group === t.group && o.id !== t.id && isOpen(o));
  return open.length < v.settings.workers.lanes_per_group;
}

/** Tests run at most `tests.ahead` screens ahead of their group, except where other screens wait for this one. */
export function testsAhead(v: View, t: TaskRecord): boolean {
  if (t.kind !== 'tests' || !t.screen || t.phase !== '4') return true;
  const screenOf = (id: string | null): TaskRecord | undefined => v.tasks.findLast((o) => o.kind === 'screen' && o.screen === id);
  const own = screenOf(t.screen);
  if (own && v.tasks.some((o) => o.status === 'pending' && o.id !== own.id && dependencies(v, o).some((d) => d.id === own.id))) return true;
  const ahead = v.tasks.filter((o) => o.kind === 'tests' && o.phase === '4' && o.id !== t.id && o.group === t.group
    && (isOpen(o) || o.status === 'done') && (screenOf(o.screen)?.status ?? 'pending') === 'pending');
  return ahead.length < v.settings.tests.ahead;
}

/** Back-pressure: no new screen while a queue is full or a shared fault shows on two screens. */
export function slow(v: View): boolean {
  const b = v.settings.backpressure;
  const byFile = new Map<string, Set<string>>();
  for (const f of v.faults) {
    if (f.status === 'open' && f.file && f.screen && /^(shared|frontend\/(kit|theme))\//.test(f.file)) byFile.set(f.group, (byFile.get(f.group) ?? new Set()).add(f.screen));
  }
  return v.run.trialQueue > b.trial_queue || v.run.gateQueue > b.gate_queue
    || v.requests.filter((r) => r.status === 'open').length > b.fixer_queue
    || [...byFile.values()].some((s) => s.size >= 2);
}

/** One worker warms the shared front, the others wait for it, then start `fanout.stagger_s` apart (design 4.8). */
export function warmAllows(v: View, job: JobName, now: number): boolean {
  const front = v.run.fronts[job];
  if (!front) return true;
  if (!front.warmed && now - front.first < v.settings.fanout.warm_timeout_s * 1000) return false;
  return now - front.last >= v.settings.fanout.stagger_s * 1000;
}

export type Money = 'fits' | 'wait' | 'pause';
export function money(v: View, job: JobName): Money {
  const held = v.run.flights.filter((f) => f.seat).reduce((sum, f) => sum + (v.run.firstCost[f.job] ?? 0), 0);
  const first = v.run.firstCost[job] ?? 0;
  const fits = (spent: number, cap: number, extra: number): boolean => spent + extra + first <= cap;
  const all = (extra: number): boolean => fits(v.run.spentBuild, v.settings.budget.build, extra) && fits(v.run.spentPhase, v.settings.budget.phase, extra);
  if (all(held)) return 'fits';
  return held > 0 ? 'wait' : 'pause';
}

export function startTasks(v: View, now: number, holdScreens: boolean): Action[] {
  const actions: Action[] = [];
  let seats = v.settings.workers.max - v.run.flights.filter((f) => f.seat && takesSeat(f)).length;
  // Work that already holds a lease goes before anything new.
  const back = inOrder(v, v.tasks.filter((t) => v.run.flights.some((f) => f.task === t.id && f.wantsSeat)), now);
  for (const t of back) {
    if (takesSeat(t) && seats <= 0) break;
    actions.push({ do: 'resume', task: t.id });
    if (takesSeat(t)) seats -= 1;
  }
  if (v.run.outage && now < v.run.outage.until) return actions;
  if (v.run.diskFreeGb < v.settings.disk.free_min_gb) return actions;

  const pending = v.tasks.filter((t) => t.status === 'pending' && !t.brief.give_up && !v.run.flights.some((f) => f.task === t.id));
  const sorted = inOrder(v, pending, now);
  const ordered = [...sorted.filter((t) => t.holds_lease), ...sorted.filter((t) => !t.holds_lease)];
  const isSlow = slow(v);
  let open = v.tasks.filter(isOpen).length;
  const front = { ...v.run.fronts };
  const taken: TaskRecord[] = [];
  for (const t of ordered) {
    if (takesSeat(t) && seats <= 0) continue;
    if (pending.some((o) => (o.brief.stop_first as string[] | undefined)?.includes(t.id))) continue; // that one goes first
    const answers = t.kind === 'shared-fix' || t.brief.answers === true || t.brief.dispute === true;
    if (!answers && open >= 2 * v.settings.workers.max) continue;
    if (t.kind === 'screen' && !t.holds_lease && (isSlow || holdScreens)) continue;
    if (!dependenciesMet(v, t) || !testsAhead({ ...v, tasks: withStarted(v, taken) }, t)) continue;
    const seen: View = { ...v, tasks: withStarted(v, taken), run: { ...v.run, fronts: front } };
    if (!laneFree(seen, t) || !leaseFree(seen, t)) continue;
    const job = jobFor(t, v.settings);
    if (!warmAllows(seen, job, now) || v.run.noRoom.includes(job)) continue;
    const cost = money(v, job);
    if (cost === 'wait') continue;
    if (cost === 'pause') { actions.push({ do: 'pause', because: 'The budget is used up.' }); break; }
    actions.push({ do: 'start', task: t.id, job });
    taken.push(t);
    front[job] = { first: front[job]?.first ?? now, last: now, warmed: front[job]?.warmed ?? false };
    open += 1;
    if (takesSeat(t)) seats -= 1;
  }
  return actions;
}

function withStarted(v: View, taken: TaskRecord[]): TaskRecord[] {
  return taken.length === 0 ? v.tasks : v.tasks.map((t) => (taken.includes(t) ? { ...t, status: 'running', holds_lease: true } : t));
}
