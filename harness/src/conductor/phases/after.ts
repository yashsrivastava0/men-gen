/** The two previews, phase 6 (changes, after a first preview that was not approved) and phase 7 (the backend). */
import { byKey, FINAL, type View } from '../decide/view.ts';
import { empty, passed, type PhaseDefinition, type PhasePlan } from './plan.ts';

const changing = (v: View): boolean => v.changes.some((c) => !['done', 'held', 'cancelled'].includes(c.status));

/** One change is worked on at a time: while it waits for a person's answer there is nothing to run. */
const unanswered = (v: View): boolean => v.changes.some((c) => c.status === 'asking' && v.questions.some((q) => q.id === `q_${c.id}` && q.answer === null));

/** Wishes may come at any preview; `changes` says which tasks they need. */
function withChanges(v: View): PhasePlan {
  const plan = empty();
  // a job planned again every tick keeps the conductor from resting: no "needs you", and a command never ends
  if (changing(v) && !unanswered(v)) plan.jobs.push({ key: 'changes', kind: 'changes' });
  return plan;
}

const CARDS = {
  preview1: { text: 'Your app is ready to try. Is it right?', options: ['Approve and build the backend', 'I want changes'] },
  preview2: { text: 'Your app now runs on its own database. Is it right?', options: ['Approve', 'I want changes'] },
};
/** A preview's card, asked again after each finished change. */
const card = (v: View, which: keyof typeof CARDS) => ({ id: v.changes.length ? `${which}:${v.changes.length}` : which, ...CARDS[which] });

function preview(which: keyof typeof CARDS): (v: View) => PhasePlan {
  return (v) => {
    const plan = withChanges(v);
    const shown = v.run.jobs.includes(which) || v.questions.some((q) => q.id === which);
    if (!shown) plan.jobs.push({ key: which, kind: 'preview' });
    if (shown && v.build.approvals[which] === null && !changing(v)) plan.asks.push(card(v, which));
    plan.done = v.build.approvals[which] !== null && !changing(v);
    return plan;
  };
}

/** The first preview's card was answered with something else than the yes. */
const declined = (v: View): boolean => v.build.approvals.preview1 === null && v.questions.some((q) => q.id.split(':')[0] === 'preview1' && q.answer !== null);

export const preview1: PhaseDefinition = {
  phase: 'preview1', name: 'First preview', says: 'Try your app.',
  plan: (v) => {
    const plan = preview('preview1')(v);
    return declined(v) && !changing(v) ? { ...plan, asks: [], done: true, next: '6' } : plan;
  },
};
export const preview2: PhaseDefinition = { phase: 'preview2', name: 'Second preview', says: 'Try it with the real database.', plan: preview('preview2') };
/** Phase 6 is the open door for wishes. It ends only by a user action: "build the backend" or the yes to the first preview. */
export const phase6: PhaseDefinition = {
  phase: '6', name: 'Changes', says: 'Making your change.',
  plan: (v) => {
    const plan = withChanges(v);
    if (v.changes.length && v.build.approvals.preview1 === null && !changing(v)) plan.asks.push(card(v, 'preview1'));
    plan.done = v.build.approvals.preview1 !== null && !changing(v);
    return plan;
  },
};

/** A repair of the join may mend the frontend too; the gate then checks every screen on both stores again. */
const JOIN_PATHS = ['backend/', 'shared/calls/', 'shared/rules/', 'frontend/screens/'];
const JOIN_ASK = 'The app does not yet run on the database as it does without one; the faults say which proof failed. Find the cause and repair it. '
  + `For this task you may write under ${JOIN_PATHS.join(', ')} (never under backend/generated/ or backend/migrations/): a mistake in the frontend is repaired here too. Never edit a test.`;

export const phase7: PhaseDefinition = {
  phase: '7', name: 'Backend', says: 'Adding the server and database.',
  plan: (v) => {
    const plan = empty();
    const marks = new Set(v.verifications.map((r) => r.item));
    if (!marks.has('backend-ready')) plan.jobs.push({ key: 'backend-ready', kind: 'backend-ready' });
    else if (!marks.has('backend-plan')) plan.jobs.push({ key: 'backend-plan', kind: 'backend-plan' });
    else {
      const tasks = v.tasks.filter((t) => t.kind === 'backend' && !t.brief.by_code).map((t) => String(t.brief.key).split('~')[0]!);
      const fixes = v.tasks.filter((t) => t.brief.join_fix === true);
      // what a finished repair named is judged again by the next join, not repaired twice
      const repaired = new Set(fixes.filter((t) => t.status === 'done').flatMap((t) => t.brief.faults as string[]));
      const broken = v.faults.filter((f) => f.status === 'open' && f.check.startsWith('join:') && !repaired.has(f.id)).map((f) => f.id);
      const resting = fixes.every((t) => FINAL.has(t.status));
      if (broken.length && resting) plan.tasks.push({ key: `join-fix:${fixes.length + 1}`, kind: 'fix', role: 'backend', phase: '7', title: 'Repairing the database connection', place: 90, brief: { join_fix: true, faults: broken, paths: JOIN_PATHS, join: JOIN_ASK } });
      else if (resting && tasks.every((k) => passed(v, k) && byKey(v, k)) && !marks.has('backend-join')) plan.jobs.push({ key: 'backend-join', kind: 'backend-join' });
    }
    plan.done = marks.has('backend-join') && v.build.store === 'pg';
    return plan;
  },
};
