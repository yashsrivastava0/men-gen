/** Runs one code job and says how it ended. A job that throws did not run; it never counts as passed. */
import type { TaskRecord } from '../../contracts/index.ts';
import { messageOf } from '../../core/index.ts';
import { FINAL, type JobResult, type JobSpec } from '../decide/view.ts';
import { lastRecorded, passedJob, type Parts } from '../parts.ts';
import { ask } from '../questions.ts';
import { notProven } from '../snapshot.ts';
import { runIntakeJob, runSkeleton, startPreview } from './skeleton.ts';
import { writeReports } from './reports.ts';
import { notTried, openFaults, runVerify } from './verify.ts';

export function startJob(p: Parts, job: JobSpec): void {
  p.memory.jobs.add(job.key);
  void run(p, job).catch((e: unknown): JobResult => ({ ok: false, ran: false, say: `This step broke: ${messageOf(e)}` }))
    .then((result) => p.inbox.push({ is: 'job', key: job.key, result }));
}

async function run(p: Parts, job: JobSpec): Promise<JobResult> {
  switch (job.kind) {
    case 'intake': return runIntakeJob(p);
    case 'skeleton': return runSkeleton(p);
    case 'verify': return runVerify(p, job);
    case 'preview': return preview(p, job.key as 'preview1' | 'preview2');
    case 'requests': await addTasks(p, await p.d.requests.tick()); return passedJob;
    case 'changes': await addTasks(p, await p.d.changes.tick()); return passedJob;
    case 'backend-plan': {
      const plan = await p.d.backend.plan(p.memory.model!);
      await addTasks(p, plan.map((t, i) => ({ kind: 'backend', role: 'backend', phase: '7', place: i, ...t, brief: { key: `backend:${t.area ?? i}`, ...t.brief } })));
      return mark(p, job.key);
    }
    case 'backend-ready': {
      const r = await p.d.backend.ready();
      return r.ok ? mark(p, job.key) : { ok: false, ran: true, say: r.say };
    }
    case 'backend-join': {
      // this run judges anew: what still fails is opened again below
      for (const f of p.d.state.faults()) if (f.status === 'open' && f.check.startsWith('join:')) await p.d.state.saveFault({ ...f, status: 'fixed' });
      const r = await p.d.backend.join();
      if (r.not_run?.length) await p.d.state.addVerifications(notTried(p.memory.model!, r.not_run, p.d.state.verifications(), lastRecorded(p.d) ?? '', p.tasks.now()));
      if (!r.ok) {
        // a proof nobody could run is no fault and no try; after the last repair a person decides
        const tried = p.d.state.tasks().filter((t) => t.brief.join_fix === true && FINAL.has(t.status)).length;
        if (!r.problems?.length || tried >= p.d.config.settings.tries.per_fault) return { ok: false, ran: true, say: r.say };
        await writeReports(p, await openFaults(p, r.problems, null, true), { picture: false });
        return passedJob; // no mark: phase 7 repairs, then joins again
      }
      if (p.d.state.build().store !== 'pg') await p.d.state.saveBuild({ store: 'pg' });
      return mark(p, job.key);
    }
  }
}

async function mark(p: Parts, item: string): Promise<JobResult> {
  await p.d.state.addVerifications([{ item, check: 'step', screen: null, verdict: 'pass', unsteady: false, fingerprint: '', commit: lastRecorded(p.d) ?? '', at: p.tasks.now() }]);
  return passedJob;
}

/** Tasks another part asks for. The same key is never made twice. */
async function addTasks(p: Parts, list: Partial<TaskRecord>[]): Promise<void> {
  for (const t of list) {
    const key = t.brief?.key;
    if (key !== undefined && p.d.state.tasks().some((x) => x.brief.key === key)) continue;
    if (t.id && p.d.state.tasks().some((x) => x.id === t.id)) continue;
    await p.tasks.fromPartial(t);
  }
}

async function preview(p: Parts, which: 'preview1' | 'preview2'): Promise<JobResult> {
  const url = await startPreview(p);
  if (!url) return { ok: false, ran: false, say: 'The preview did not start.' };
  if (p.d.state.build().app_version === 'v0') await p.d.state.saveBuild({ app_version: 'v1' });
  const first = which === 'preview1';
  await ask(p.d.state, notProven(p, first
    ? { id: which, text: 'Your app is ready to try. Is it right?', options: ['Approve and build the backend', 'I want changes'] }
    : { id: which, text: 'Your app now runs on its own database. Is it right?', options: ['Approve', 'I want changes'] }), p.tasks.now());
  return passedJob;
}
