/** Carries out what `decide` said. State is saved before anything starts (design 4.1). Returns true when something changed. */
import { messageOf } from '../../core/index.ts';
import { FINAL, type Action, type View } from '../decide/view.ts';
import type { Parts } from '../parts.ts';
import { afterJudge } from '../own-tests.ts';
import { submitPlaceholder } from '../placeholder.ts';
import { ask } from '../questions.ts';
import { notProven } from '../snapshot.ts';
import { end, finish, letGo, pauseBuild, startWorker, submit } from '../worker.ts';
import { startJob } from './jobs.ts';

export async function perform(p: Parts, v: View, a: Action): Promise<boolean> {
  const { d, tasks, memory, flights } = p;
  switch (a.do) {
    case 'gate': d.gate.tick(); return false;
    case 'create':
      await tasks.create(v, a.task);
      // a repair while the person tries the app is work at full meaning: a crash in it must come back paused
      if (['preview1', '6', 'preview2'].includes(v.build.phase) && d.state.build().status === 'needs_user') await d.state.saveBuild({ status: 'running', paused_because: null });
      return true;
    case 'start': return startWorker(p, a.task, a.job);
    case 'resume': flights.release(a.task); return true;
    case 'submit':
      memory.submitted.add(a.task);
      // on the list until its answer is worked in: with nothing else at work the build would come to rest in between
      void submit(p, a.task).catch((e: unknown) => end(p, a.task, 'blocked', `The gate broke: ${messageOf(e)}`)).finally(() => memory.submitted.delete(a.task)).then(() => p.inbox.push({ is: 'tick' }), (e: unknown) => d.state.log({ kind: 'error', result: 'fail', what: 'gate result not saved', why: messageOf(e) }));
      return true;
    case 'placeholder':
      await submitPlaceholder(p, a.task, a.say);
      return d.state.task(a.task).status === 'publishing';
    case 'end': await end(p, a.task, a.status, a.say, a.status === 'blocked' ? 'dependency' : undefined); return true;
    case 'tidy': await finish(p, a.task); return true;
    case 'judged': return afterJudge(p, a.task);
    case 'again': {
      const next = await tasks.again(a.task);
      await tasks.patch(next.id, {}, { neighbour: a.because });
      d.state.log({ kind: 'decision', result: 'ok', what: 'a placeholder is tried again: a screen it leads to is there now', task: next.id, screen: next.screen, because: a.because });
      return true;
    }
    case 'halt':
      if (flights.stoppedBy(a.task)) return false;
      await flights.stop(a.task, 'stop');
      return true;
    case 'stop-first': // the worker goes back to waiting; its copy stays, its lease goes
      for (const id of a.tasks) {
        if (flights.has(id)) await flights.stop(id, 'stop');
        const t = d.state.task(id);
        if (FINAL.has(t.status) || t.status === 'publishing') continue;
        await letGo(p, id, t.status === 'needs_user' ? {} : { status: 'pending', step: 'waiting' });
      }
      return true;
    case 'unblock': await tasks.patch(a.task, { status: 'pending', step: 'waiting' }); return true;
    case 'judge-again':
      await tasks.again(a.task);
      await d.state.leases.release(a.task);
      return true;
    case 'join-faults': {
      const t = d.state.task(a.task);
      const more = (key: string) => [...((t.brief[key] as string[] | undefined) ?? []), ...a.faults];
      // `untold`: a worker already at work hears of them between two turns (worker `notes`)
      await tasks.patch(a.task, { brief: { ...t.brief, faults: more('faults'), untold: more('untold') } });
      return true;
    }
    case 'close-faults':
      for (const f of d.state.faults()) if (a.faults.includes(f.id)) await d.state.saveFault({ ...f, status: a.status });
      return true;
    case 'job': startJob(p, a.job); return true;
    case 'ask': await ask(d.state, notProven(p, a.ask), tasks.now()); return true;
    case 'phase':
      await d.state.saveBuild({ phase: a.to });
      d.state.emit('phase.changed', { phase: a.to });
      memory.fronts = {}; // the shared block is built again
      return true;
    case 'warn-budget': memory.warned = true; d.state.emit('budget.warning', { spent: v.run.spentBuild, cap: v.settings.budget.build }); return true;
    case 'pause': await pauseBuild(p, a.because); return true;
    case 'finish': await d.state.saveBuild({ status: 'finished', paused_because: null }); return true;
  }
}
