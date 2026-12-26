/** Phases 2a and 2b: the look and the rules, then kit, calls and demo data (design 1.3, 4.4). */
import type { View } from '../decide/view.ts';
import { exampleTests } from './screens.ts';
import { empty, passed, type PhaseDefinition } from './plan.ts';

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
    plan.done = plan.tasks.every((t) => passed(v, t.key));
    if (areasOf(v).every((a) => passed(v, `calls:${a}`))) plan.tasks.push(...exampleTests(v));
    return plan;
  },
};
