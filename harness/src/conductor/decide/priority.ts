/** Who goes first (design 4.4): level, inherited level, age, lane turn, place, ID. Pure. */
import type { TaskRecord } from '../../contracts/index.ts';
import { isScreen, laneOf } from './lanes.ts';
import { isOpen, type View } from './view.ts';

export function dependencies(v: View, t: TaskRecord): TaskRecord[] {
  return t.depends_on.map((id) => {
    const named = v.tasks.find((x) => x.id === id);
    const key = String(named?.brief.key ?? id).split('~')[0];
    return v.tasks.findLast((x) => String(x.brief.key ?? x.id).split('~')[0] === key) ?? named;
  }).filter((x): x is TaskRecord => x !== undefined);
}

export function level(v: View, t: TaskRecord): number {
  if (t.kind === 'shared-fix') return t.brief.shared_fault ? 0 : 1;
  if (t.brief.freeze) return 0; // a frozen part is a shared fault
  if (t.brief.dispute || t.brief.answers) return 1;
  if (t.kind === 'example' || t.brief.hard) return 2;
  if (t.kind === 'screen') return v.tasks.some((o) => isScreen(o) && laneOf(v.model, o) === laneOf(v.model, t) && isOpen(o)) ? 3 : 2;
  if (t.kind === 'tests' || t.kind === 'journey-tests') return 4;
  return t.kind === 'review' ? 5 : 3;
}

/** A task takes the level of the most urgent task that waits for it, and rises one level for each `age_step_min`. */
export function effective(v: View, t: TaskRecord, now: number): number {
  const waiters = v.tasks.filter((o) => o.status === 'pending' && dependencies(v, o).some((d) => d.id === t.id));
  const inherited = Math.min(level(v, t), ...waiters.map((o) => level(v, o)));
  const waited = Math.max(0, now - Date.parse(t.created));
  return Math.max(0, inherited - Math.floor(waited / (v.settings.queue.age_step_min * 60_000)));
}

/** When this lane last started a screen; 0 for never. The lane that waited longest goes first. */
export function laneTurn(v: View, lane: string): number {
  return Math.max(0, ...v.tasks.filter((t) => isScreen(t) && laneOf(v.model, t) === lane).map((t) => Number(t.brief.started_at ?? 0)));
}

export function inOrder(v: View, tasks: TaskRecord[], now: number): TaskRecord[] {
  // among equals the hardest screen first: if it cannot be built, the user should hear of it early
  const rank = new Map(tasks.map((t) => [t.id, [effective(v, t, now), t.brief.hard ? 0 : 1, isScreen(t) ? laneTurn(v, laneOf(v.model, t)) : 0, t.place] as const]));
  return [...tasks].sort((a, b) => {
    const [x, y] = [rank.get(a.id)!, rank.get(b.id)!];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3] || (a.id < b.id ? -1 : 1);
  });
}
