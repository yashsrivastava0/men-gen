/**
 * Who may be written at the same time (design 4.6; the owner asked for one worker for each user journey, its screens
 * one after another). A screen belongs to the first journey, by ID, that goes through it. Screens of different
 * journeys are written side by side, except two that follow each other in some journey: they hand over to each other.
 * The groups of intake are clusters of links, 5 for 20 screens, so as lanes they kept most workers idle. Pure.
 */
import type { AppModel, TaskRecord } from '../../contracts/index.ts';

export const isScreen = (t: TaskRecord): boolean => t.kind === 'screen' || t.kind === 'example';

/** The lane of a screen task. A screen on no journey stays with its group. */
export function laneOf(model: AppModel | null, t: Pick<TaskRecord, 'screen' | 'group'>): string {
  const journeys = model?.journeys ?? {};
  const first = t.screen ? Object.keys(journeys).sort().find((id) => journeys[id]!.steps.some((s) => s.screen === t.screen)) : undefined;
  return first ?? t.group ?? t.screen ?? '';
}

/** Is one of the two screens the step right after the other in any journey? */
export function handsOver(model: AppModel | null, a: string | null, b: string | null): boolean {
  if (!a || !b || a === b) return false;
  return Object.values(model?.journeys ?? {}).some(({ steps }) => steps.some((step, i) => {
    const next = steps[i + 1]?.screen;
    return (step.screen === a && next === b) || (step.screen === b && next === a);
  }));
}
