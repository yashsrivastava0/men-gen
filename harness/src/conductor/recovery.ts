/** After a restart (design 4.14): the gate first, then leftovers, then every task that was at work goes back. Costs no model money. */
import { FINAL } from './decide/view.ts';
import type { Parts } from './parts.ts';
import { answer } from './questions.ts';
import { letGo } from './worker.ts';

export const CRASHED = 'I stopped unexpectedly. Nothing is spent until you press resume.';

/** `wanted`: a person already pressed resume, so the build does not wait for it again. */
export async function recover(p: Parts, wanted: boolean): Promise<void> {
  const { d, tasks } = p;
  const crashed = ['running', 'needs_user', 'stopping'].includes(d.state.build().status) && d.state.tasks().length > 0;
  await d.processes.killLeftovers();
  if (d.state.publications().length > 0) await d.gate.recover(); // live goes back to its recorded commit before anything else looks at it
  for (const t of d.state.tasks()) {
    if (t.status !== 'running' && t.status !== 'waiting') continue;
    if (d.state.changes().some((c) => c.task === t.id && !['done', 'held', 'cancelled'].includes(c.status))) continue; // it holds the working copy of a change that goes on
    if (t.brief.by_code) { // the code job makes it again
      await tasks.patch(t.id, { status: 'cancelled', step: 'cancelled', holds_lease: false });
      continue;
    }
    // same copy, same lease, no try counted; a request or question it waited for is asked again by the worker
    // it goes on in its saved conversation, as after a pause: a new one pays to read everything again (design 4.14)
    const replay = t.conversations.at(-1);
    await tasks.patch(t.id, { status: 'pending', step: 'waiting', waiting_on: null, restarts: t.restarts + 1 }, replay ? { replay } : undefined);
  }
  // a worker that waited for a person is gone now: its folders are free until the answer (B1)
  for (const t of d.state.tasks()) if (t.status === 'needs_user' && t.holds_lease) await letGo(p, t.id, {});
  await finishAnswers(p);
  // a change that is over has no work left: what still stands there would only keep its files from the next one
  const over = new Set(d.state.changes().filter((c) => ['done', 'held', 'cancelled'].includes(c.status)).map((c) => c.id));
  for (const t of d.state.tasks()) if (t.change && over.has(t.change) && !FINAL.has(t.status)) await tasks.patch(t.id, { status: 'cancelled', step: 'cancelled', holds_lease: false });
  for (const t of d.state.tasks()) {
    if (['done', 'placeholder', 'failed', 'cancelled', 'blocked'].includes(t.status) && t.holds_lease) await tasks.patch(t.id, { holds_lease: false });
  }
  await d.state.leases.rebuild(d.state.tasks().filter((t) => t.holds_lease));
  await d.workspace.cleanLeftovers(d.state.tasks().filter((t) => !['done', 'placeholder', 'failed', 'cancelled'].includes(t.status)));
  const status = d.state.build().status;
  // who asks to go on goes on, also after Ctrl+C twice: that process ended while it was still stopping
  if (wanted) await d.state.saveBuild({ status: 'running', paused_because: null });
  else if (crashed && status === 'stopping') await d.state.saveBuild({ status: 'stopped', paused_because: null });
  else if (crashed && status === 'running') await d.state.saveBuild({ status: 'paused', paused_because: CRASHED });
}

/** The process may have died between an answer and what the answer does. */
async function finishAnswers(p: Parts): Promise<void> {
  const { d, tasks } = p;
  const { approvals } = d.state.build();
  for (const q of d.state.questions()) {
    const card = q.id.split(':')[0] as keyof typeof approvals;
    if (q.answer === null && approvals[card]) await answer(d.state, q.id, 'Yes', tasks.now());
    const t = q.task ? d.state.tasks().find((x) => x.id === q.task) : undefined;
    if (!t || q.answer === null) continue;
    if (t.status === 'needs_user' && t.waiting_on === q.id) {
      await tasks.patch(t.id, { status: 'pending', step: 'waiting', waiting_on: null }, { answers_given: [`${q.text} ${q.answer}`] });
    } else if (q.id === `task:${t.id}` && q.answer === 'Try again' && (!FINAL.has(t.status) || t.status === 'failed') && !d.state.tasks().some((x) => x.retry_of === t.id)) {
      await tasks.again(t.id);
    }
  }
}
