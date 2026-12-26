/** The two previews, phase 6 (the user's changes) and phase 7 (the backend). The first two wait for a person. */
import { byKey, type View } from '../decide/view.ts';
import { empty, passed, type PhaseDefinition, type PhasePlan } from './plan.ts';

const changing = (v: View): boolean => v.changes.some((c) => !['done', 'held', 'cancelled'].includes(c.status));

/** Wishes may come at any preview; `changes` says which tasks they need. */
function withChanges(v: View): PhasePlan {
  const plan = empty();
  if (changing(v)) plan.jobs.push({ key: 'changes', kind: 'changes' });
  return plan;
}

function preview(which: 'preview1' | 'preview2', ask: { text: string; options: string[] }): (v: View) => PhasePlan {
  return (v) => {
    const plan = withChanges(v);
    const shown = v.run.jobs.includes(which) || v.questions.some((q) => q.id === which);
    if (!shown) plan.jobs.push({ key: which, kind: 'preview' });
    // asked again after each finished change
    const again = v.changes.length ? `${which}:${v.changes.length}` : which;
    if (shown && v.build.approvals[which] === null && !changing(v)) plan.asks.push({ id: again, ...ask });
    plan.done = v.build.approvals[which] !== null && !changing(v);
    return plan;
  };
}

export const preview1: PhaseDefinition = {
  phase: 'preview1', name: 'First preview', says: 'Try your app.',
  plan: preview('preview1', { text: 'Your app is ready to try. Is it right?', options: ['Approve and build the backend', 'I want changes'] }),
};
export const preview2: PhaseDefinition = {
  phase: 'preview2', name: 'Second preview', says: 'Try it with the real database.',
  plan: preview('preview2', { text: 'Your app now runs on its own database. Is it right?', options: ['Approve', 'I want changes'] }),
};
/** Phase 6 is the open door for wishes. It ends only by a user action: "build the backend" or the second yes. */
export const phase6: PhaseDefinition = { phase: '6', name: 'Changes', says: 'Making your change.', plan: withChanges };

export const phase7: PhaseDefinition = {
  phase: '7', name: 'Backend', says: 'Adding the server and database.',
  plan: (v) => {
    const plan = empty();
    const marks = new Set(v.verifications.map((r) => r.item));
    if (!marks.has('backend-ready')) plan.jobs.push({ key: 'backend-ready', kind: 'backend-ready' });
    else if (!marks.has('backend-plan')) plan.jobs.push({ key: 'backend-plan', kind: 'backend-plan' });
    else {
      const tasks = v.tasks.filter((t) => t.kind === 'backend' && !t.brief.by_code).map((t) => String(t.brief.key).split('~')[0]!);
      if (tasks.every((k) => passed(v, k) && byKey(v, k)) && !marks.has('backend-join')) plan.jobs.push({ key: 'backend-join', kind: 'backend-join' });
    }
    plan.done = marks.has('backend-join') && v.build.store === 'pg';
    return plan;
  },
};
