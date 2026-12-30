/** Phases 3 and 4: the examples and the user's yes, then one hard screen alone, then the rest by group (design 4.4, 4.6). */
import { answerOf, byKey, FINAL, type NewTask, type View } from '../decide/view.ts';
import { chosen, empty, passed, settled, type PhaseDefinition } from './plan.ts';
import { galleryReview } from './shared.ts';

const titleOf = (v: View, id: string): string => v.model?.screens[id]?.title || id;
const groupOf = (v: View, id: string): string | null =>
  v.model?.screens[id]?.group || Object.entries(v.model?.groups ?? {}).find(([, g]) => g.screens.includes(id))?.[0] || null;

/** Every screen in the build order: group by group, each in its own order. */
export function screenOrder(v: View): string[] {
  const grouped = Object.values(v.model?.groups ?? {}).flatMap((g) => g.screens);
  const known = Object.keys(v.model?.screens ?? {});
  return [...grouped.filter((id) => known.includes(id)), ...known.filter((id) => !grouped.includes(id)).sort()];
}
export const examplesOf = (v: View): string[] => v.model?.examples ?? [];
export const restOf = (v: View): string[] => screenOrder(v).filter((id) => !examplesOf(v).includes(id));

const testTask = (v: View, id: string, phase: '3' | '4', place: number): NewTask => ({
  key: `tests:${id}`, kind: 'tests', role: 'test-writer', phase, title: `Writing tests for ${titleOf(v, id)}`, screen: id, group: groupOf(v, id), place,
});
export const exampleTests = (v: View): NewTask[] => examplesOf(v).map((id, i) => testTask(v, id, '3', i));
const restTests = (v: View): NewTask[] => restOf(v).map((id, i) => testTask(v, id, '4', i));

export const phase3: PhaseDefinition = {
  phase: '3', name: 'Example screens', says: 'Making the example screens.',
  plan: (v) => {
    const plan = empty();
    const ids = examplesOf(v);
    plan.tasks = exampleTests(v);
    ids.forEach((id, i) => plan.tasks.push({
      key: `screen:${id}`, kind: 'example', role: 'example', phase: '3', title: titleOf(v, id), screen: id, group: groupOf(v, id), place: 100 + i,
      after: [`tests:${id}`, ...(i ? [`screen:${ids[i - 1]}`] : [])],
    }));
    // a new look asks for the art director and the kit again, then for a new yes (design 8.3)
    const looks = v.tasks.filter((t) => t.kind === 'art-direction').length;
    const reviewed = !byKey(v, 'review:kit') || galleryReview(v, plan); // the new kit's gallery, before the new card
    const built = ['art', 'kit'].every((k) => passed(v, k)) && ids.every((id) => passed(v, `screen:${id}`)) && reviewed;
    const yes = v.build.approvals.examples !== null || !v.settings.preview.wait_for_examples || ids.length === 0;
    if (built && !yes) {
      plan.tasks.push(...restTests(v)); // tests do not depend on the look, so they run while the user looks
      plan.asks.push({ id: looks > 1 ? `examples:${looks}` : 'examples', text: 'Your turn: do you like this look?', options: ['Yes, build the rest', 'Change the look'] });
    }
    plan.done = built && yes;
    return plan;
  },
};

/** The first writer of a shared value goes before the other writers. Edges only go forward in one order, so no cycle. */
export function firstWriters(v: View, id: string): string[] {
  const order = [...examplesOf(v), ...restOf(v)];
  const before: string[] = [];
  for (const shared of Object.values(v.model?.shared ?? {})) {
    const writers = order.filter((s) => shared.written_by.some((w) => w === s || w.startsWith(`${s}.`)));
    if (writers.includes(id) && writers[0] !== id) before.push(writers[0]!);
  }
  return [...new Set(before)];
}

export const phase4: PhaseDefinition = {
  phase: '4', name: 'Screens', says: 'Building your screens.',
  plan: (v) => {
    const plan = empty();
    const rest = restOf(v);
    const hard = v.model?.hard_screen && rest.includes(v.model.hard_screen) ? v.model.hard_screen : null;
    plan.tasks = restTests(v);
    rest.forEach((id, i) => plan.tasks.push({
      key: `screen:${id}`, kind: 'screen', role: 'screen', phase: '4', title: titleOf(v, id), screen: id, group: groupOf(v, id), place: 100 + i,
      after: [`tests:${id}`, ...(hard && id !== hard ? [`screen:${hard}`] : []), ...(id === hard ? [] : firstWriters(v, id).map((w) => `screen:${w}`))],
      brief: id === hard ? { hard: true } : {},
    }));
    const hardTask = hard ? byKey(v, `screen:${hard}`) : undefined;
    if (hardTask?.status === 'placeholder' && !chosen(hardTask) && answerOf(v, 'hard-screen') !== 'Go on without it') {
      plan.holdScreens = 'the hardest screen did not work';
      plan.asks.push({ id: 'hard-screen', text: `I could not build "${hardTask.title}", the hardest screen. Shall I build the others?`, options: ['Go on without it', 'Stop'] });
    }
    plan.done = rest.every((id) => settled(v, `screen:${id}`)) && !plan.holdScreens;
    return plan;
  },
};

export const allScreensSettled = (v: View): boolean => screenOrder(v).every((id) => FINAL.has(byKey(v, `screen:${id}`)?.status ?? 'pending'));
