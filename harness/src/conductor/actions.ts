/** Everything a person can do, each with one plain sentence back (design 8.2). */
import type { BuildRecord, QuestionRecord, UserAction } from '../contracts/index.ts';
import { FINAL } from './decide/view.ts';
import { raiseBudget } from './budget.ts';
import { moveOver } from './moved.ts';
import type { Parts } from './parts.ts';
import { pause, resume, stop } from './pause-stop.ts';
import { submitPlaceholder } from './placeholder.ts';
import { answer } from './questions.ts';
import { end, requireTask } from './worker.ts';

type Said = { ok: boolean; say: string };
const yes = (say: string): Said => ({ ok: true, say });
const no = (say: string): Said => ({ ok: false, say });

export async function act(p: Parts, a: UserAction): Promise<Said> {
  const { d, tasks } = p;
  const build = d.state.build();
  if (p.memory.moved && !['pause', 'stop', 'move-over'].includes(a.do)) return no(p.memory.moved);
  switch (a.do) {
    case 'move-over':
      return moveOver(p);
    case 'pause':
      if (build.status === 'paused') return no('It is already paused.');
      await pause(p);
      return yes('Paused. Each worker finishes its turn, then stops.');
    case 'resume':
      if (build.status === 'running') return no('It is already running.');
      await resume(p);
      return yes('Going on.');
    case 'stop':
      await stop(p);
      return yes('Stopped. Everything published is kept.');
    case 'approve': {
      if (build.approvals[a.what]) return no('You already said yes.');
      // an early yes to the second preview would finish the build without anybody seeing it
      if (a.what === 'preview2' && !d.state.questions().some((q) => q.answer === null && q.id.split(':')[0] === 'preview2')) return no('The second preview has not been shown to you yet.');
      await d.state.saveBuild({ approvals: { ...build.approvals, [a.what]: tasks.now() }, ...(build.status === 'needs_user' ? { status: 'running' as const, paused_because: null } : {}) });
      await answerCard(p, a.what);
      return yes(a.what === 'examples' ? 'Good. Building the rest in this look.' : 'Good.');
    }
    case 'build-backend': {
      if (build.phase !== 'preview1' && build.phase !== '6') return no('The backend comes after the first preview.');
      if (d.state.changes().some((c) => !['done', 'held', 'cancelled'].includes(c.status))) return no('A change is still running. Press again when it is done.');
      await d.state.saveBuild({ phase: '7', status: 'running', paused_because: null, approvals: { ...build.approvals, preview1: build.approvals.preview1 ?? tasks.now() } });
      await answerCard(p, 'preview1');
      d.state.emit('phase.changed', { phase: '7' });
      return yes('Adding the server and database.');
    }
    case 'answer':
      return answered(p, a.question, a.text);
    case 'wish': {
      if (atPreview(build)) {
        const change = await d.changes.wish(a.text, { ...(a.screen ? { screen: a.screen } : {}), ...(a.element ? { element: a.element } : {}) });
        if (build.status === 'finished' || build.status === 'needs_user') await d.state.saveBuild({ status: 'running', paused_because: null });
        return yes(change.say || 'I will make this change.');
      }
      // before there is an app to try, the wish waits and is made at the first preview
      const change = await d.changes.wish(a.text, { ...(a.screen ? { screen: a.screen } : {}), ...(a.element ? { element: a.element } : {}), later: true });
      return yes(change.say || 'Noted. I will make this change as soon as your app is ready to try.');
    }
    case 'retry': {
      const t = requireTask(p, a.task);
      if (!['blocked', 'needs_user', 'failed', 'placeholder', 'cancelled'].includes(t.status)) return no('This is still being worked on.');
      if (p.flights.has(a.task)) { // a blocked one may still be talking, in the folder the next one goes on in
        await p.flights.stop(a.task, 'stop');
        p.flights.end(a.task);
      }
      await tasks.again(a.task);
      await d.state.leases.release(a.task);
      await wake(p);
      return yes(`Trying "${t.title}" again.`);
    }
    case 'placeholder': {
      const t = requireTask(p, a.task);
      if (!t.screen || !['screen', 'example'].includes(t.kind) || t.change) return no('Nothing can stand in for this part. You can try again or stop.');
      if (!['blocked', 'needs_user', 'pending', 'cancelled'].includes(t.status)) return no('This is still being worked on.');
      await submitPlaceholder(p, a.task, 'This screen is not built yet.', true);
      if (d.state.task(a.task).status !== 'publishing') return no('Another piece of work holds this screen. Try again in a moment.');
      await wake(p);
      return yes(`"${t.title}" becomes a placeholder. The rest of the app works around it.`);
    }
    case 'cancel': {
      const t = requireTask(p, a.task);
      if (FINAL.has(t.status)) return no('This is already finished.');
      if (t.status === 'publishing') return no('This is being published and can no longer be cancelled.');
      if (p.flights.has(a.task)) await p.flights.stop(a.task, 'cancel');
      else await end(p, a.task, 'cancelled', 'You cancelled it.');
      return yes(`"${t.title}" is cancelled.`);
    }
    case 'restore': {
      // no running task may undo the restore (A10)
      for (const t of d.state.tasks()) {
        if (!t.holds_lease || FINAL.has(t.status)) continue;
        if (t.status === 'publishing') return no('Something is being published. Try again in a moment.');
        if (p.flights.has(t.id)) {
          await p.flights.stop(t.id, 'cancel');
          p.flights.end(t.id); // ended here, not when its late answer arrives: the gate refuses while it holds files
        }
        await end(p, t.id, 'cancelled', 'Cancelled, because you went back to an older version.');
      }
      const made = await d.gate.restore(a.version, a.data);
      return yes(`You are back at ${a.version}. It is saved as ${made.app_version ?? 'a new version'}.`);
    }
    case 'raise-budget':
      if (!Number.isInteger(a.build) || a.build <= d.config.settings.budget.build) return no('The new budget must be higher than the old one.');
      raiseBudget(d.config, d.state, a.build);
      p.memory.warned = false;
      return yes('The budget is raised. Press resume to go on.');
  }
}

/** A change on hold is tried again or dropped; the change service closes the question. */
async function heldChange(p: Parts, q: QuestionRecord, text: string): Promise<Said> {
  const { d } = p;
  const [, change = ''] = q.id.split(':');
  if (!q.options.includes(text)) return no(`Press ${q.options.map((o) => `"${o}"`).join(' or ')}.`);
  if (text === q.options[0]) {
    const build = d.state.build();
    if (!atPreview(build)) return no('Your app is still being built. Try this again at the next preview.');
    await d.changes.retry(change);
  } else await d.changes.cancel(change);
  if (['finished', 'needs_user'].includes(d.state.build().status)) await d.state.saveBuild({ status: 'running', paused_because: null });
  return yes(text === q.options[0] ? 'Trying it again.' : 'Dropped. Your app is as it was.');
}

/** Wishes come at a preview, or when the build is done. */
const atPreview = (build: BuildRecord): boolean => ['preview1', 'preview2', '6'].includes(build.phase) || build.status === 'finished';

/** The card may have been shown again after a change, with a number behind its name. */
async function answerCard(p: Parts, card: string): Promise<void> {
  for (const q of p.d.state.questions()) if (q.id.split(':')[0] === card && q.answer === null) await answer(p.d.state, q.id, 'Yes', p.tasks.now());
}

async function wake(p: Parts): Promise<void> {
  if (p.d.state.build().status === 'needs_user') await p.d.state.saveBuild({ status: 'running', paused_because: null });
}

/** An answer may also be a decision: an approval, a way out of a stop, or a fact for phase 0. */
async function answered(p: Parts, id: string, text: string): Promise<Said> {
  const { d, tasks } = p;
  const q = d.state.questions().find((x) => x.id === id);
  if (!q) return no('I do not know that question.');
  if (q.answer !== null) return no('You already answered this.');
  const card = id.split(':')[0]!;
  if (card === 'held') return heldChange(p, q, text);
  if ((card === 'examples' || card === 'preview1' || card === 'preview2') && text === q.options[0]) {
    return card === 'preview1' ? act(p, { do: 'build-backend' }) : act(p, { do: 'approve', what: card });
  }
  await answer(d.state, id, text, tasks.now());
  if (text === 'Stop') return act(p, { do: 'stop' });
  if (id === 'country' || id === 'currency') await d.state.saveBuild({ answers: { ...d.state.build().answers, [id]: text } });
  if (card === 'examples') { // another look: art director, then the kit and its gallery review, then the card again
    const look: string[] = [];
    for (const kind of ['art-direction', 'kit', 'review']) {
      const last = d.state.tasks().findLast((t) => t.kind === kind && (kind !== 'review' || !!t.brief.gallery));
      if (!last) continue;
      const next = await tasks.again(last.id);
      look.push(next.id);
      if (kind !== 'review') await tasks.patch(next.id, {}, { wish: text });
    }
    // the examples are written again, once the new look is there: they are what the person looks at (M8)
    const examples = new Map(d.state.tasks().filter((t) => t.kind === 'example').map((t) => [String(t.brief.key ?? t.id).split('~')[0], t.id]));
    for (const id of examples.values()) {
      const next = await tasks.again(id);
      await tasks.patch(next.id, { depends_on: [...next.depends_on, ...look] }, { wish: text });
    }
    // what a look cannot answer is made at the first preview, as a change with its own tests
    const look_only = d.changes.aboutLook?.(text) ?? true;
    if (!look_only) await d.changes.wish(text, { later: true });
    await wake(p);
    return yes(look_only ? 'I will change the look and show it to you again.' : 'I will change the look and show it to you again. The rest of what you asked I will make when your app is ready to try.');
  }
  if (id.startsWith('job:')) delete p.memory.jobFailures[id.split(':').slice(1, -1).join(':')];
  if (id.startsWith('placeholders:') && text === 'Try them again') {
    for (const t of d.state.tasks()) if (t.status === 'placeholder' && t.phase === d.state.build().phase && !t.brief.by_user) await tasks.again(t.id);
  }
  if (id.startsWith('task:') && q.task) {
    if (text === 'Try again') return act(p, { do: 'retry', task: q.task });
    if (text === 'Leave a placeholder') return act(p, { do: 'placeholder', task: q.task });
  }
  const asker = q.task ? d.state.tasks().find((t) => t.id === q.task) : undefined;
  if (asker?.status === 'needs_user' && asker.waiting_on === id && !p.flights.has(asker.id)) { // a new conversation gets the answer
    await tasks.patch(asker.id, { status: 'pending', step: 'waiting', waiting_on: null, brief: { ...asker.brief, answers_given: [...((asker.brief.answers_given as string[] | undefined) ?? []), `${q.text} ${text}`] } });
  }
  await wake(p);
  return yes('Thank you.');
}
