/** Phases 2a and 2b: the look and the rules, then kit, calls and demo data (design 1.3, 4.4). */
import { byKey, FINAL, type View } from '../decide/view.ts';
import { exampleTests } from './screens.ts';
import { empty, passed, settled, type PhaseDefinition, type PhasePlan } from './plan.ts';

/** The page with every part in every state (template/runtime/shell `kitGallery`); a finding about it carries this as its screen. */
export const GALLERY = '__kit';
const GALLERY_ASK = `Not a screen: the gallery, one page with every part of this app in every state it declares. Open it with look, screen "${GALLERY}", also dark and with large text. `
  + `Answer the questions below instead of the screen questions. Give every finding the screen "${GALLERY}" and the part's name in where. `
  + 'If the page cannot be shown to you, answer every question not_seen, say why in the note and end with done, not cannot.';
const GALLERY_QUESTIONS = [
  'Is the main button the clearest part, and is there only one kind of it?',
  'Do all parts look like one family: height, corner, depth, space?',
  'Are pressed, busy, grey, wrong, chosen and empty each drawn on purpose?',
  'Do loading, empty and error look designed, and do they say what to do?',
  'Can every text be read, also large and in the dark, with nothing cut?',
  'Does it look like a template: default blue button, purple gradient, rows of equal cards?',
].map((text, i) => ({ id: String(i + 1), text }));

/** `done`, then gallery review (design 5.2): one review of each new kit, then one repair of what hurts. True when both are over. */
export function galleryReview(v: View, plan: PhasePlan): boolean {
  if (!passed(v, 'kit')) return false;
  plan.tasks.push({ key: 'review:kit', kind: 'review', role: 'reviewer', phase: v.build.phase, title: 'Looking at the parts every screen uses', place: 90, after: ['kit'], brief: { gallery: GALLERY_ASK, questions: GALLERY_QUESTIONS } });
  const review = byKey(v, 'review:kit');
  if (!review || !FINAL.has(review.status)) return false;
  const findings = v.findings.filter((f) => f.screen === GALLERY && f.status === 'open' && f.weight !== 'taste').map((f) => f.id);
  const key = `review-fix:kit:${review.id}`;
  if (findings.length && !byKey(v, key)) plan.tasks.push({ key, kind: 'fix', role: 'fixer', phase: v.build.phase, title: 'Improving the parts every screen uses', place: 91, brief: { findings, paths: ['frontend/kit/'] } });
  return findings.length === 0 || settled(v, key);
}

export const phase2a: PhaseDefinition = {
  phase: '2a', name: 'Look and rules', says: 'Choosing the look and writing your rules.',
  plan: (v) => {
    const plan = empty();
    plan.tasks = [
      { key: 'art', kind: 'art-direction', role: 'art-director', phase: '2a', title: 'Choosing the look', place: 0 },
      { key: 'rules', kind: 'rules', role: 'rules', phase: '2a', title: 'Writing the rules', place: 1 },
    ];
    plan.done = passed(v, 'art') && passed(v, 'rules');
    return plan;
  },
};

export const areasOf = (v: View): string[] => [...new Set(Object.values(v.model?.calls ?? {}).map((c) => c.area))].sort();

export const phase2b: PhaseDefinition = {
  phase: '2b', name: 'Shared parts', says: 'Building the pieces every screen uses.',
  plan: (v) => {
    const plan = empty();
    const after = ['art', 'rules'];
    plan.tasks.push({ key: 'kit', kind: 'kit', role: 'kit', phase: '2b', title: 'Building the parts every screen uses', place: 0, after });
    plan.tasks.push({ key: 'data', kind: 'data', role: 'data', phase: '2b', title: 'Writing demo data', place: 1, after });
    areasOf(v).forEach((area, i) => {
      // The tests come first: they wait for the code and neither pass nor block until it is there (A1).
      plan.tasks.push({ key: `call-tests:${area}`, kind: 'tests', role: 'test-writer', phase: '2b', title: `Writing tests for the ${area} calls`, area: `calls/${area}`, place: 10 + i, after, brief: { calls_area: area } });
      plan.tasks.push({ key: `calls:${area}`, kind: 'calls', role: 'calls', phase: '2b', title: `Writing the ${area} calls`, area, place: 40 + i, after: [...after, `call-tests:${area}`] });
    });
    const built = plan.tasks.every((t) => passed(v, t.key));
    plan.done = galleryReview(v, plan) && built;
    if (areasOf(v).every((a) => passed(v, `calls:${a}`))) plan.tasks.push(...exampleTests(v));
    return plan;
  },
};
