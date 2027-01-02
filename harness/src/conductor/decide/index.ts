/** `decide`: state and time in, actions out. No file, no clock, no random number (design 4.1, 4.5). */
import type { TaskRecord } from '../../contracts/index.ts';
import { nextPhase, phaseOf } from '../phases/index.ts';
import { placeholders, type PhasePlan } from '../phases/plan.ts';
import { atTheJudge, ownOf } from '../own-tests.ts';
import { dependencies } from './priority.ts';
import { repair } from './repair.ts';
import { startTasks } from './start.ts';
import { answerOf, asked, byKey, FINAL, goesAgain, goesWithout, keyOf, type Action, type View } from './view.ts';

const JOB_TRIES = 3; // the first run and 2 retries, then a person is asked
const REPAIR_PHASES = new Set(['2b', '3', '4', '5', 'preview1', '6', '7', 'preview2']);

export function decide(v: View, now: number): Action[] {
  const actions: Action[] = [];
  if (v.run.gateQueue > 0) actions.push({ do: 'gate' }); // a paused build still finishes its batch
  if (!['running', 'needs_user'].includes(v.build.status)) return actions;

  if (!v.run.warned && v.run.spentBuild >= v.settings.budget.build * v.settings.budget.warn_at) actions.push({ do: 'warn-budget' });
  if (v.run.spentBuild >= v.settings.budget.build || v.run.spentPhase >= v.settings.budget.phase) {
    return [...actions, { do: 'pause', because: 'The budget is used up.' }];
  }

  for (const t of v.tasks) {
    if (t.brief.by_code) continue; // written and handed in by a code job
    if (FINAL.has(t.status) && t.copy && !v.run.flights.some((f) => f.task === t.id) && !v.run.submitted.includes(t.id) && !changeOpen(v, t)) actions.push({ do: 'tidy', task: t.id });
    if (t.status === 'publishing' && !v.run.flights.some((f) => f.task === t.id) && !v.run.submitted.includes(t.id)) actions.push({ do: 'submit', task: t.id });
    if (t.status === 'blocked' && v.run.flights.some((f) => f.task === t.id)) actions.push({ do: 'halt', task: t.id });
    if (t.status === 'pending' && typeof t.brief.give_up === 'string') actions.push({ do: 'placeholder', task: t.id, say: t.brief.give_up });
    if (atTheJudge(t) && !v.requests.some((r) => r.id === ownOf(t).judge && (r.status === 'open' || r.status === 'working'))) actions.push({ do: 'judged', task: t.id });
    const holders = t.status === 'pending' ? stopFirst(v, t) : [];
    if (holders.length) actions.push({ do: 'stop-first', tasks: holders });
  }

  const again = v.tasks.filter((t) => goesAgain(t) && !v.run.flights.some((f) => f.task === t.id) && !v.run.submitted.includes(t.id));
  if (again.length) return [...actions, ...again.map((t): Action => ({ do: 'judge-again', task: t.id }))];

  const plan = phaseOf(v.build.phase).plan(v);
  const changes: Action[] = [...missingTasks(v, plan), ...(REPAIR_PHASES.has(v.build.phase) ? repair(v) : []), ...dependants(v), ...neighbourStands(v)];
  if (changes.length) return [...actions, ...changes]; // look again with the new tasks in place

  const asks = [...plan.asks, ...tooManyPlaceholders(v), ...stoppedTasks(v), ...failedJobs(v)].filter((a) => !asked(v, a.id));
  actions.push(...asks.map((ask): Action => ({ do: 'ask', ask })));

  const recheck = recheckJob(v);
  const jobs = [...plan.jobs, ...(recheck ? [recheck] : []), ...(v.requests.some((r) => r.status === 'open') ? [{ key: 'requests', kind: 'requests' as const }] : [])];
  for (const job of jobs) if (jobMayRun(v, job.key, now) && !(job.kind === 'verify' && v.run.jobs.some(checksLive))) actions.push({ do: 'job', job });

  const hold = plan.holdScreens !== null || tooManyPlaceholders(v).some((a) => answerOf(v, a.id) === null);
  const starts = startTasks(v, now, hold);
  actions.push(...starts);

  if (phaseClosed(v, plan) && jobs.length === 0 && !hold) {
    const to = plan.next ?? nextPhase(v.build.phase);
    if (to) actions.push({ do: 'phase', to });
    else if (v.build.phase === 'preview2' || v.build.approvals.preview2 !== null) actions.push({ do: 'finish' });
  }
  return actions;
}

/** `brief.stop_first`: who still holds a lease and is not on the way through the gate (design 4.13). */
const stopFirst = (v: View, t: TaskRecord): string[] => ((t.brief.stop_first as string[] | undefined) ?? [])
  .filter((id) => v.tasks.some((o) => o.id === id && o.holds_lease && o.status !== 'publishing' && !FINAL.has(o.status)));

/** The editor's copy is the change copy: it stays until the change ends. */
const changeOpen = (v: View, t: TaskRecord): boolean => v.changes.some((c) => c.task === t.id && !['done', 'held', 'cancelled'].includes(c.status));

function missingTasks(v: View, plan: PhasePlan): Action[] {
  const made = new Set<string>();
  const actions: Action[] = [];
  for (const task of plan.tasks) {
    if (byKey(v, task.key)) continue;
    if (!(task.after ?? []).every((k) => made.has(k) || byKey(v, k))) continue; // its dependency comes in the next round
    made.add(task.key);
    actions.push({ do: 'create', task });
  }
  return actions;
}

/** A task whose dependency failed is blocked, and comes back when that one is made good. */
function dependants(v: View): Action[] {
  const actions: Action[] = [];
  for (const t of v.tasks) {
    const bad = dependencies(v, t).filter((d) => (d.status === 'failed' && !goesWithout(d)) || d.status === 'cancelled');
    if (t.status === 'pending' && bad.length) actions.push({ do: 'end', task: t.id, status: 'blocked', say: `It needs "${bad[0]!.title}", which did not work.` });
    if (t.status === 'blocked' && t.brief.blocked_by === 'dependency' && bad.length === 0) actions.push({ do: 'unblock', task: t.id });
  }
  return actions;
}

/** A screen may have failed for want of the one it leads to. Once that one is there it gets one more try, and only one. */
function neighbourStands(v: View): Action[] {
  if (!['3', '4', '5'].includes(v.build.phase)) return [];
  const main = v.tasks.filter((t) => t.screen && ['screen', 'example'].includes(t.kind) && byKey(v, keyOf(t).split('~')[0]!) === t);
  return main.filter((t) => t.status === 'placeholder' && t.change === null && !t.brief.neighbour).flatMap((t): Action[] => {
    const leads = Object.values(v.model?.screens[t.screen!]?.actions ?? {}).flatMap((a) => [a.leads_to, ...a.other_ways.map((o) => o.leads_to)]);
    const seen = Number(t.brief.started_at ?? Date.parse(t.updated)); // its last worker saw the app as it was then
    const now = main.find((o) => o.id !== t.id && o.status === 'done' && leads.includes(o.screen!) && Date.parse(o.updated) > seen);
    return now ? [{ do: 'again', task: t.id, because: now.screen! }] : [];
  });
}

function tooManyPlaceholders(v: View): { id: string; text: string; options: string[] }[] {
  const list = placeholders(v, v.build.phase);
  if (list.length <= v.settings.repair.placeholders_max) return [];
  return [{ id: `placeholders:${v.build.phase}`, text: `Several screens did not work: ${list.map((t) => t.title).join(', ')}.`, options: ['Leave them and go on', 'Try them again', 'Stop'] }];
}

/** Every stop offers a way out: try again, a placeholder where one can stand in, or stop. */
function stoppedTasks(v: View): { id: string; text: string; options: string[]; task: string }[] {
  return v.tasks.filter((t) => byKey(v, keyOf(t).split('~')[0]!) === t && !t.brief.by_code)
    .filter((t) => (t.status === 'blocked' && t.brief.blocked_by !== 'dependency' && !goesAgain(t))
      || (t.status === 'needs_user' && !t.waiting_on)
      || (t.status === 'failed' && !goesWithout(t) && !['fix', 'shared-fix', 'change'].includes(t.kind) && t.change === null)
      || (t.status === 'cancelled' && !['fix', 'shared-fix', 'review', 'change'].includes(t.kind) && t.change === null))
    .map((t) => ({
      id: `task:${t.id}`, task: t.id, text: t.status === 'failed' ? `I could not finish "${t.title}". ${t.outcome?.say ?? ''}`.trim() : `"${t.title}" stopped. ${whyStopped(t)}`.trim(),
      options: offered(t),
    }));
}

/** Work that was finished and then held up still carries its worker's own "done": that is no reason for a stop. */
const whyStopped = (t: TaskRecord): string => (t.status === 'blocked' && typeof t.brief.why === 'string' ? t.brief.why : t.outcome?.say ?? String(t.brief.why ?? ''));

/** The first one is the recommended one. `--answers yes` takes it once; the second time it leaves the placeholder (cli/drive.ts). */
function offered(t: View['tasks'][number]): string[] {
  if (!t.screen || !['screen', 'example'].includes(t.kind)) return ['Try again', 'Stop'];
  return ['Try again', 'Leave a placeholder', 'Stop'];
}

function failedJobs(v: View): { id: string; text: string; options: string[] }[] {
  return Object.entries(v.run.jobFailures).filter(([, f]) => f.times % JOB_TRIES === 0 || f.ran)
    .map(([key, f]) => ({ id: `job:${key}:${f.times}`, text: f.say, options: ['Try again', 'Stop'] }));
}

/** Two checks of the published app would load their data into one folder. The later one waits. */
const checksLive = (key: string): boolean => /^(whole|recheck):/.test(key);

function jobMayRun(v: View, key: string, now: number): boolean {
  if (v.run.jobs.includes(key)) return false;
  const failure = v.run.jobFailures[key];
  if (failure && (failure.ran || failure.times % JOB_TRIES === 0) && answerOf(v, `job:${key}:${failure.times}`) !== 'Try again') return false;
  return now - (v.run.lastRun[key] ?? -Infinity) >= 1000;
}

/** Finished screens are looked at again after a shared change; changes close together share one look. */
function recheckJob(v: View): { key: string; kind: 'verify'; screens: string[] } | null {
  if (!['3', '4'].includes(v.build.phase)) return null;
  const newest = v.revisions.at(-1)?.revision ?? 0;
  const seen = Math.max(0, ...v.verifications.filter((r) => r.item.startsWith('recheck:')).map((r) => Number(r.item.split(':')[1])));
  const screens = v.tasks.filter((t) => ['screen', 'example'].includes(t.kind) && t.status === 'done').map((t) => t.screen!);
  const settling = v.tasks.some((t) => t.kind === 'shared-fix' && !FINAL.has(t.status));
  return newest > seen && screens.length > 0 && !settling ? { key: `recheck:${newest}`, kind: 'verify', screens: [...new Set(screens)] } : null;
}

export function phaseClosed(v: View, plan: PhasePlan): boolean {
  return plan.done && v.run.gateQueue === 0 && v.run.gateIdle && v.run.jobs.length === 0
    && v.tasks.filter((t) => t.phase === v.build.phase || t.kind === 'shared-fix').every((t) => FINAL.has(t.status))
    && !v.requests.some((r) => r.status === 'open' || r.status === 'working');
}
