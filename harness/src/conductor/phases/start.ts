/** Phases 0 and 1: code only, no worker (design 2.4, 2.9). Both may run again from the start after a crash. */
import { answerOf } from '../decide/view.ts';
import { empty, type PhaseDefinition } from './plan.ts';

export const phase0: PhaseDefinition = {
  phase: '0', name: 'Check', says: 'Checking your plan and this computer.',
  plan: (v) => {
    const plan = empty();
    const open = v.questions.some((q) => q.task === null && q.answer === null);
    if (!open) plan.jobs.push({ key: 'intake', kind: 'intake' });
    return plan; // the job itself moves the build to phase 1
  },
};

export const phase1: PhaseDefinition = {
  phase: '1', name: 'Skeleton', says: 'Setting up. You can already click through the empty screens.',
  plan: (v) => {
    const plan = empty();
    plan.done = v.run.head !== null && v.model !== null;
    if (!plan.done && answerOf(v, 'skeleton') !== 'Stop') plan.jobs.push({ key: 'skeleton', kind: 'skeleton' });
    return plan;
  },
};
