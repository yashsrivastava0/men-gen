/** The shape of one phase: what should exist now, what code should do now, and when it is finished. Pure. */
import type { Phase, TaskRecord } from '../../contracts/index.ts';
import { byKey, FINAL, goesWithout, keyOf, type Ask, type JobSpec, type NewTask, type View } from '../decide/view.ts';

export interface PhasePlan {
  tasks: NewTask[];
  jobs: JobSpec[];
  asks: Ask[];
  /** its own exit check; "every task final, gate empty, fixers idle" is added by `decide` */
  done: boolean;
  /** where a done phase goes, when that is not the next one in order */
  next?: Phase;
  /** no new screen starts while this is set: a person must speak first */
  holdScreens: string | null;
}
export interface PhaseDefinition { phase: Phase; name: string; says: string; plan(v: View): PhasePlan }

export const empty = (): PhasePlan => ({ tasks: [], jobs: [], asks: [], done: false, holdScreens: null });
export const settled = (v: View, key: string): boolean => FINAL.has(byKey(v, key)?.status ?? 'pending');
export const passed = (v: View, key: string): boolean => {
  const t = byKey(v, key);
  return !!t && (t.status === 'done' || t.status === 'placeholder' || goesWithout(t));
};
export const ofPhase = (v: View, phase: Phase): TaskRecord[] => v.tasks.filter((t) => t.phase === phase);

/** A person took "leave it as a placeholder" for this task, so it does not hold anything up. */
export const chosen = (t: TaskRecord | undefined): boolean => t?.brief.by_user === true;

export function placeholders(v: View, phase: Phase): TaskRecord[] {
  return ofPhase(v, phase).filter((t) => t.status === 'placeholder' && !chosen(t) && byKey(v, keyOf(t).split('~')[0]!) === t);
}

/** The marker a finished check of live leaves in the verification records. */
export const verified = (v: View, item: string): boolean => v.verifications.some((r) => r.item === item);
