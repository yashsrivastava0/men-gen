/** One worker from task to result: copy, context, conversation, and what each result means (design 4.3, 5.1). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { CheckReport, FaultRecord, JobName, TaskRecord, WorkerResult } from '../contracts/index.ts';
import { HarnessError, messageOf, newId } from '../core/index.ts';
import { afterTries, thirdTry } from './decide/retry.ts';
import { goesWithout } from './decide/view.ts';
import { writeReports } from './effects/reports.ts';
import { handover } from './handover.ts';
import { bestTry, ownOf, ownTests } from './own-tests.ts';
import { shortenTests } from './shorten-tests.ts';
import { lastRecorded, type Parts } from './parts.ts';

const RESTARTS_MAX = 5;
const HARNESS_FAULTS_MAX = 3;
const RETESTS_MAX = 2; // how often the tests of one screen task go back to their writer
const REVIEWS_MAX = 2; // conversations of one review that end without an answer
const LOOKED_MOST = 40;
const TURNS_IN_MINUTES_MAX = 40; // `minutes_max` is meant for a job of so many turns; the kit has 120 and gets the time for them
const NEEDS_NO_STUB = new Set(['kit', 'rules', 'calls', 'data']);

const screensOf = (task: TaskRecord): { screen?: string; screens?: string[] } => (task.screen ? { screen: task.screen } : task.screens?.length ? { screens: task.screens } : {});

/** Inside a change the change copy takes live's place (A2). */
export function sourceOf(p: Parts, task: TaskRecord): string {
  const change = task.change ? p.d.state.changes().find((c) => c.id === task.change) : undefined;
  const editor = change?.task && change.task !== task.id ? p.d.state.tasks().find((t) => t.id === change.task) : undefined;
  return editor?.copy ?? p.d.paths.live;
}

/** The system text a saved conversation was held with; null when it has nothing to go on with (runner `replay`). */
async function savedSystem(p: Parts, conversation: string): Promise<string[] | null> {
  try {
    const rows = (await p.d.state.transcript(conversation).read()) as { message?: { role: string; content: unknown } }[];
    const messages = rows.flatMap((r) => (r.message ? [r.message] : []));
    if (messages[0]?.role !== 'system' || !messages.some((m) => m.role === 'user')) return null;
    return (messages[0].content as { text: string }[]).map((c) => c.text);
  } catch {
    return null; // a lost transcript: a new conversation over the files
  }
}

/** State is saved with the new attempt number before anything starts. Returns false when the lease is not free. */
export async function startWorker(p: Parts, id: string, job: JobName): Promise<boolean> {
  const { d, tasks, flights, inbox } = p;
  const before = d.state.task(id);
  if (!(await d.state.leases.grant(id, before.lease))) return false;
  const attempt = before.attempt + 1;
  const at = d.clock.now().getTime();
  flights.add(id, attempt, job);
  const front = p.memory.fronts[job];
  p.memory.fronts[job] = { hash: front?.hash ?? '', first: front?.first ?? at, last: at, warmed: front?.warmed ?? false };
  const { replay, untold, ...brief } = before.brief; // `replay`: set by recovery, the conversation to go on with
  const saved = typeof replay === 'string' ? await savedSystem(p, replay) : null;
  const conversation = saved ? String(replay) : newId('cnv');
  await tasks.patch(id, {
    status: 'running', step: before.role === 'test-writer' ? 'writing tests' : 'building', attempt, holds_lease: true, waiting_on: null,
    conversations: saved ? before.conversations : [...before.conversations, conversation],
    brief: { ...brief, ...(saved && untold ? { untold } : {}), started_at: at, try3: thirdTry(before, d.config.settings) }, // a new conversation reads every fault in its task message
  });
  void work(p, id, job, conversation, saved).then(
    (result) => inbox.push({ is: 'worker', task: id, attempt, result }),
    // the copy or the context could not be made: a lost worker, not a try
    (error) => inbox.push({ is: 'worker', task: id, attempt, result: { kind: 'paused', why: `restart: ${messageOf(error)}`, used: d.state.task(id).used, lastResults: [] } }),
  );
  return true;
}

async function work(p: Parts, id: string, job: JobName, conversation: string, saved: string[] | null): Promise<WorkerResult> {
  const { d, tasks, flights } = p;
  const s = d.config.settings;
  let task = d.state.task(id);
  const from = sourceOf(p, task);
  // a conversation that goes on has not heard what was published meanwhile: `notes` tells it, so what it has seen stays
  const seen = (): number => (saved ? d.state.task(id).seen_revision : d.state.build().shared_revision);
  if (!task.copy) {
    const copy = await d.workspace.makeCopy(task, from);
    // what the copy was made from, not where live stands now: it may have moved meanwhile
    task = await tasks.patch(id, { copy, base_commit: await d.workspace.head(copy), seen_revision: seen() });
  } else {
    const lost = task.brief.let_go ? await overtaken(p, task, from) : [];
    if (lost.length) task = await startOver(p, task, lost);
    const base = await d.workspace.syncCopy(task, from);
    task = await tasks.patch(id, { base_commit: base, seen_revision: seen() });
  }
  const finished = task.brief.hand_in === true && task.files.length + task.model_ops.length > 0;
  if (task.brief.let_go) task = await tasks.patch(id, {}, { let_go: false, hand_in: false });
  // its work was done and only a check could not run: the gate looks at it again before a model is asked anything
  if (finished) return { kind: 'capped', why: 'handed in again as it stood', used: task.used, lastResults: [] };
  const model = await d.models.load(from);
  // whoever takes up begun work (after a move to a newer builder, a lost worker) hears how it stands; this conversation is the last in the list
  const begun = !saved && typeof task.brief.handover !== 'string' && task.files.length + task.model_ops.length > 0 ? task.conversations.at(-2) : undefined;
  const told = begun ? await handover(p, task, begun) : task.brief.handover;
  const fresh = await d.context.build(task, {
    appDir: task.copy!, model, notes: d.state.revisions(), faults: d.state.faults(), findings: d.state.findings(),
    ...(typeof told === 'string' ? { handover: told } : {}),
  });
  const context = saved ? { ...fresh, system: saved } : fresh; // the same system prompt, or the saved conversation cannot go on
  const front = p.memory.fronts[job];
  if (front) front.hash = context.hash;
  const role = d.roleOf(task.role);
  const items = Math.max(1, (task.brief.requests as unknown[] | undefined)?.length ?? 1); // a fixer's time grows with its requests
  const before = (task.brief.used_before as TaskRecord['used'] | undefined) ?? { turns: 0, active_ms: 0, cost_micro_usd: 0 };
  const attempt = task.attempt;
  if (flights.attemptOf(id) !== attempt || flights.stoppedBy(id)) return { kind: 'paused', why: 'stopped', used: task.used, lastResults: [] };
  const handle = d.runner.run({
    task, job, backup: task.brief.backup === true, conversation, context, tools: d.toolbox.toolsFor(role, task),
    limits: { // `used` counts over all conversations, so a new try starts from what was used before it
      turns: before.turns + s.task.turns_max[task.role], cost_micro_usd: before.cost_micro_usd + s.task.cost_max[task.role],
      minutes: before.active_ms / 60_000 + s.task.minutes_max * (task.role === 'shared-fixer' ? items : Math.max(1, s.task.turns_max[task.role] / TURNS_IN_MINUTES_MAX)),
    },
    notes: () => notes(p, id, attempt),
    onUse: async (used) => { if (d.state.task(id).attempt === attempt) await tasks.patch(id, { used }); },
  });
  flights.attach(id, attempt, handle);
  if (d.state.build().status === 'paused') handle.pause();
  return handle.result;
}

/** Its folders were free for a while: the files it wrote that others have published since (B1, A4). */
async function overtaken(p: Parts, task: TaskRecord, from: string): Promise<string[]> {
  if (!task.base_commit || !task.files.length) return [];
  const head = await p.d.workspace.head(from);
  if (head === task.base_commit) return [];
  // a starting point the source no longer knows: nothing can be said about what changed, so nothing of the copy is trusted
  const changed = await p.d.workspace.changedPaths(from, task.base_commit, head).catch(() => null);
  const moved = changed && new Set(changed.map((m) => m.path.toLowerCase()));
  return task.files.filter((f) => !moved || moved.has(f.path.toLowerCase())).map((f) => f.path);
}

/** Its older version would silently undo theirs, so the work starts again over the files as they are now. */
async function startOver(p: Parts, task: TaskRecord, lost: string[]): Promise<TaskRecord> {
  await p.d.workspace.removeCopy(task);
  const copy = await p.d.workspace.makeCopy({ ...task, copy: null }, sourceOf(p, task));
  const said = `While you were stopped, others published files you had written (${lost.slice(0, 10).join(', ')}). Your folders hold the published files again: write your part anew over them.`;
  p.d.state.log({ kind: 'decision', result: 'ok', what: 'work started again over newer files', task: task.id, role: task.role, ...screensOf(task), files: lost.slice(0, 20) });
  return p.tasks.patch(task.id, { copy, files: [], model_ops: [] }, { handover: [task.brief.handover, said].filter((x) => typeof x === 'string').join('\n') });
}

/**
 * A worker that has ended holds nothing while a person decides: others go on (B1). The copy stays, and is looked at again
 * before it goes on (`overtaken`). A worker that is still there and waits in `ask_user` keeps its folders.
 */
export async function letGo(p: Parts, id: string, change: Partial<TaskRecord>): Promise<void> {
  await p.tasks.patch(id, { ...change, holds_lease: false }, { let_go: true });
  await p.d.state.leases.release(id);
}

const needsUser = (p: Parts, id: string, say: string, waitingOn: string | null = null): Promise<void> =>
  letGo(p, id, { status: 'needs_user', step: 'needs you', waiting_on: waitingOn, outcome: { kind: 'cannot', say, notes: null, commit: null } });

/** Between turns: wait for a seat, bring the copy up to date, tell what changed. Only recorded revisions (A8). */
async function notes(p: Parts, id: string, attempt: number): Promise<string[]> {
  const { d, flights, inbox, tasks } = p;
  await flights.needSeat(id, () => inbox.push({ is: 'tick' }));
  const task = d.state.task(id);
  if (task.attempt !== attempt || task.status !== 'running') return [];
  const joined = await joinedFaults(p, id);
  const fresh = d.state.revisions().filter((n) => n.revision > task.seen_revision);
  if (fresh.length === 0) return joined;
  const base = await d.workspace.syncCopy(task, sourceOf(p, task));
  await tasks.patch(id, { base_commit: base, seen_revision: fresh.at(-1)!.revision });
  // its copy has every change now; it is told of those it feels, for each word is paid for again in every later turn.
  // Work inside a change goes by the change's own plan, which its first message brought
  const felt = task.change !== null ? [] : fresh.filter((n) => d.context.concerns?.(n, task.role) ?? true);
  return [...felt.map((n) => d.context.noteText(n)), ...joined];
}

/** Faults that joined the task after its conversation began, said once. One it has tries on, it heard from its own `done`. */
async function joinedFaults(p: Parts, id: string): Promise<string[]> {
  const task = p.d.state.task(id);
  const ids = (task.brief.untold as string[] | undefined) ?? [];
  if (!ids.length) return [];
  const faults = p.d.state.faults().filter((f) => ids.includes(f.id) && f.status === 'open' && task.tries[f.id] === undefined);
  const said = faults.length ? [await p.d.context.faultNote(task, faults, { appDir: task.copy! })] : [];
  const now = p.d.state.task(id).brief; // more may have joined meanwhile
  await p.tasks.patch(id, { brief: { ...now, untold: (now.untold as string[]).filter((x) => !ids.includes(x)) } });
  return said;
}

/** Maps every kind of result to the state machine of design 4.3. */
export async function afterWorker(p: Parts, id: string, attempt: number, r: WorkerResult): Promise<void> {
  const { d, tasks, flights } = p;
  let task = d.state.task(id);
  if (task.attempt !== attempt || flights.attemptOf(id) !== attempt) {
    d.state.log({ kind: 'decision', result: 'ok', what: 'dropped an answer of an old attempt', task: id, attempt });
    return;
  }
  const stopped = flights.stoppedBy(id);
  flights.end(id);
  // why each conversation ended: `trace` shows it. `stalled`, `capped` and `handover` leave no other trace of the reason
  const fine = ['done', 'cannot', 'paused', 'cancelled'].includes(r.kind);
  d.state.log({
    kind: 'decision', result: fine ? 'ok' : 'fail', what: 'worker ended', task: id, role: task.role, ...screensOf(task),
    attempt, end: r.kind, why: r.why, ...(r.problem ? { problem: r.problem } : {}), turns: r.used?.turns ?? 0, cost_micro_usd: r.used?.cost_micro_usd ?? 0,
  });
  if (['done', 'placeholder', 'failed', 'cancelled'].includes(task.status)) return finish(p, id);
  // the gate blocked it while the conversation went on: that stands, however the conversation ended
  if (task.status === 'blocked') return;
  if (!['provider', 'cancelled', 'paused', 'harness_fault'].includes(r.kind)) p.memory.outage = null;
  if (stopped === 'cancel') return end(p, id, 'cancelled', 'You cancelled it.');
  if (stopped === 'stop') return void (await tasks.patch(id, { status: 'pending', step: 'waiting' }));
  // what this conversation read or searched stays with the task, for whichever conversation comes next
  if (r.looked?.length) task = await tasks.patch(id, { brief: { ...task.brief, looked: [...new Set([...((task.brief.looked as string[] | undefined) ?? []), ...r.looked])].slice(-LOOKED_MOST) } });

  switch (r.kind) {
    case 'done':
      await tasks.patch(id, { status: 'done', step: 'done', outcome: task.outcome ?? { kind: 'done', say: r.why, notes: null, commit: null } });
      return finish(p, id);
    case 'cannot':
      return gaveUp(p, id, task.outcome?.kind === 'cannot' ? task.outcome.say : r.why); // the worker's own words, not the tool's answer
    case 'tries_used':
      return next(p, id, r.why);
    case 'stalled':
    case 'capped':
      return judge(p, id);
    case 'handover': {
      const n = Number(task.brief.handovers ?? 0) + 1;
      if (n > d.config.settings.context.handovers_per_task) return judge(p, id);
      const handover = await d.context.handover(task, { appDir: task.copy!, lastResults: r.lastResults });
      await tasks.patch(id, { status: 'pending', step: 'waiting', brief: { ...d.state.task(id).brief, handovers: n, handover } });
      return;
    }
    case 'provider':
      return provider(p, id, r);
    case 'refused':
      if (task.brief.backup !== true && hasBackup(p, task.role)) return void (await tasks.patch(id, { status: 'pending', step: 'waiting', brief: { ...task.brief, backup: true } }));
      return needsUser(p, id, 'The AI service would not do this part.');
    case 'cancelled':
      return end(p, id, 'cancelled', r.why || 'Cancelled.');
    case 'paused':
      if (r.why.startsWith('restart: ')) return restart(p, id, r.why.slice(9));
      // it stopped between two turns, so it goes on where it was: a new conversation would pay to learn it all again (B10)
      return void (await tasks.patch(id, { status: 'pending', step: 'waiting' }, goesOn(task)));
    case 'harness_fault':
      // never a try. Often it is this one conversation (the vendor refuses a message in it): a new one goes on over the files
      return restart(p, id, `Our builder broke here: ${r.why}`, HARNESS_FAULTS_MAX);
  }
}

/** The reason is kept, and when nothing else helps a person chooses: try again, a placeholder, or stop. */
async function gaveUp(p: Parts, id: string, say: string): Promise<void> {
  const { d, tasks } = p;
  const asked = d.state.questions().find((q) => q.task === id && q.answer === null);
  if (!asked && await ownTests(p, id, say)) return;
  const task = d.state.task(id);
  // a small model gives up early: the strong one looks once before a person is asked or a placeholder stands there
  if (!asked && task.brief.strong !== true && task.role !== 'reviewer') {
    const said = `An earlier worker gave up on this task and said: ${say}\nDo not take its word for it: look for a way with what the app has. Call cannot only when you have seen yourself that there is none.`;
    return void (await tasks.patch(id, { status: 'pending', step: 'waiting', outcome: null }, { own: { ...ownOf(task), gave_up: undefined }, strong: true, used_before: task.used, handover: [await handover(p, task), said].filter(Boolean).join('\n\n') }));
  }
  // nothing waits for these, and they can only be tried again: they end, and the honest list names them
  if (!asked && task.change === null && ['tests', 'journey-tests', 'review', 'fix', 'shared-fix'].includes(task.kind)) return end(p, id, 'failed', say);
  return needsUser(p, id, say, asked?.id ?? null);
}

/** The conversation the task's next worker goes on with (`startWorker`). */
const goesOn = (task: TaskRecord): Record<string, unknown> | undefined => (task.conversations.length ? { replay: task.conversations.at(-1) } : undefined);

/** A lost worker goes again over its files; five times without progress and it is blocked. */
async function restart(p: Parts, id: string, why: string, most = RESTARTS_MAX): Promise<void> {
  const task = p.d.state.task(id);
  const restarts = task.restarts + 1;
  p.d.state.log({ kind: 'error', result: 'fail', what: 'worker lost', task: id, ...screensOf(task), why });
  // its change was given up while it was starting: open again it would keep its files from every later change
  if (['done', 'placeholder', 'failed', 'cancelled'].includes(task.status)) return;
  if (restarts >= most) return end(p, id, 'blocked', `It stopped ${restarts} times without progress: ${why}`);
  const { handover: _old, replay: _bad, ...brief } = task.brief; // a new conversation, told anew how the work stands
  await p.tasks.patch(id, { status: 'pending', step: 'waiting', restarts, brief });
}

/** Another model that could go on. A refused key is refused for every model of its vendor. */
function hasBackup(p: Parts, job: JobName, problem?: WorkerResult['problem']): boolean {
  try {
    const [backup, own] = [p.d.modelPort.resolve(job, { backup: true }).record, p.d.modelPort.resolve(job).record];
    return problem === 'key' ? backup.vendor !== own.vendor : backup.id !== own.id;
  } catch {
    return false;
  }
}

/** Wait, then the backup of another vendor, then pause once for the whole build (design 4.8). */
async function provider(p: Parts, id: string, r: WorkerResult): Promise<void> {
  const { d, tasks, memory } = p;
  const passes = r.problem !== 'key' && r.problem !== 'billing' && r.problem !== undefined;
  // after an outage or more money the same model answers the same conversation; another key or account may mean another model
  const task = await tasks.patch(id, { status: 'pending', step: 'waiting' }, passes ? goesOn(d.state.task(id)) : undefined);
  if (d.state.build().status === 'paused') return; // another worker already said so
  if (r.problem === 'budget' || r.why.startsWith('error budget')) return pauseBuild(p, 'The budget is used up.'); // no backup can help
  const now = d.clock.now().getTime();
  const passing = r.problem !== 'key' && r.problem !== 'billing';
  const since = memory.outage?.since ?? now;
  if (passing && now - since < d.config.settings.outage.max_min * 60_000) {
    memory.outage = { since, until: now + 30_000 };
    memory.fronts = {}; // one worker tries first
    return;
  }
  // another model cannot read this conversation: its worker starts one of its own over the files
  if (task.brief.backup !== true && hasBackup(p, task.role, r.problem)) return void (await tasks.patch(id, { brief: { ...task.brief, backup: true, replay: undefined } }));
  // the vendor port's words: how much is spent, and the exact settings line to raise (O3)
  if (r.why.startsWith('error total: ')) return pauseBuild(p, `A spend limit over all builds is reached: ${r.why.slice('error total: '.length)}`);
  const plain = r.problem ? d.modelPort.plainWords?.(r.problem, r.why) : null;
  await pauseBuild(p, plain ? `${plain} Nothing is lost.` : passing ? 'The AI service is not answering.' : 'The AI service refused us. Nothing is lost.');
}

export async function pauseBuild(p: Parts, because: string): Promise<void> {
  if (p.d.state.build().status === 'paused') return;
  await p.d.state.saveBuild({ status: 'paused', paused_because: because });
  p.d.state.emit('build.changed', { status: 'paused', because });
  p.memory.fronts = {};
  p.flights.pauseAll();
}

/** At a limit without `done`: code runs `check` once; a pass goes to the gate as if `done` had been called. */
async function judge(p: Parts, id: string): Promise<void> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  if (task.role === 'reviewer') { // it has no files to judge; a model that cannot answer may not hold up the app
    if (task.done_failures + 1 >= REVIEWS_MAX) return end(p, id, 'failed', 'The reviewer gave no answer, so nobody looked at this.');
    return void (await tasks.patch(id, { status: 'pending', step: 'waiting', done_failures: task.done_failures + 1 }, { used_before: task.used }));
  }
  if (!task.copy) return end(p, id, 'blocked', 'It stopped without an answer.');
  const model = await d.models.load(sourceOf(p, task));
  const report = await d.checks.check({ appDir: task.copy, task, model }); // it retries what did not run
  if (report.verdict === 'did-not-run') {
    await tasks.patch(id, {}, { not_run: true });
    return end(p, id, 'blocked', 'A check could not run.');
  }
  const pass = report.verdict === 'pass' && task.files.length + task.model_ops.length > 0 && !(NEEDS_NO_STUB.has(task.role) && report.steps.some((s) => s.problems.length > 0));
  if (pass) {
    d.state.log({ kind: 'check', result: 'pass', what: 'finished by code at a limit', task: id, role: task.role, ...screensOf(task) });
    await tasks.patch(id, { status: 'publishing', step: 'publishing', outcome: { kind: 'done', say: 'Finished by code at a limit.', notes: { summary: 'Finished at a limit; the checks pass.', decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] }, commit: null } });
    return; // `decide` hands it to the gate
  }
  await chargeTry(p, id, report);
  return next(p, id, 'The checks still fail.');
}

const NOTHING = 'no_result';

/** The count is saved before the next attempt starts. */
async function chargeTry(p: Parts, id: string, report: CheckReport): Promise<void> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  const at = tasks.now();
  const tries = { ...task.tries };
  const charged: FaultRecord[] = [];
  for (const draft of d.checks.faultsOf(report.steps.flatMap((s) => s.problems), task.screen)) {
    const known = d.state.faults().findLast((f) => f.key === draft.key && f.status === 'open');
    const fault = { ...draft, id: known?.id ?? newId('flt'), status: 'open' as const, attempts: (known?.attempts ?? 0) + 1, first_seen: known?.first_seen ?? at, last_seen: at };
    await d.state.saveFault(fault);
    tries[fault.id] = (tries[fault.id] ?? 0) + 1;
    charged.push(fault);
  }
  // nothing was written, so nothing is wrong with it: counted like a fault, or the same model would be asked `per_task` times
  if (!charged.length) tries[NOTHING] = (tries[NOTHING] ?? 0) + 1;
  d.state.log({ kind: 'check', result: 'fail', what: 'a try counted at a limit', task: id, role: task.role, ...screensOf(task), try: task.done_failures + 1, files: task.files.slice(0, 20).map((f) => f.path) });
  await writeReports(p, charged, { task: await tasks.patch(id, { tries, done_failures: task.done_failures + 1 }), picture: false });
}

/** After a counted failure: again, the strong model, the test writer, a question, a stand-in, or failed. */
export async function next(p: Parts, id: string, why: string): Promise<void> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  // asked and left as it was, or nobody could correct it, or asked often enough: asking again would go round for ever
  const retests = d.state.tasks().filter((x) => x.kind === 'tests' && String(x.brief.key ?? '').startsWith(`retest:${task.id}:`));
  const confirmed = retests.length >= RETESTS_MAX || retests.some((x) => x.status === 'failed' || (x.status === 'done' && !x.files.length));
  const step = afterTries(task, d.state.faults(), d.config.settings, confirmed);
  const own = ownOf(task);
  if ((own.gave_up !== undefined || own.judge || step.next === 'stand-in' || step.next === 'book') && await ownTests(p, id, own.gave_up ?? why)) return;
  if (own.gave_up !== undefined) return gaveUp(p, id, own.gave_up);
  if (step.next === 'again' || step.next === 'strong') return void (await tasks.patch(id, { status: 'pending', step: 'waiting', brief: { ...task.brief, handover: await handover(p, task), used_before: task.used } }));
  if (step.next === 'tests') {
    const tries = Object.fromEntries(Object.entries(task.tries).filter(([f]) => !step.faults.includes(f)));
    const helper = await tasks.fromPartial({ kind: 'tests', role: 'test-writer', title: `Correcting a test for ${task.title}`, screen: task.screen, screens: [task.screen!], group: task.group, brief: { key: `retest:${task.id}:${task.conversations.length}`, answers: true, faults: step.faults } });
    for (const f of d.state.faults().filter((x) => step.faults.includes(x.id))) await d.state.saveFault({ ...f, status: 'dropped' });
    return void (await tasks.patch(id, { status: 'pending', step: 'waiting', tries, done_failures: Math.max(0, task.done_failures - step.faults.length), depends_on: [...task.depends_on, helper.id] }));
  }
  if (step.next === 'book') return needsUser(p, id, `The plan is unclear: ${step.fault.message}`);
  // it opens, so nothing is put in its place without asking
  const best = step.next === 'stand-in' ? bestTry(task) : undefined;
  if (best) return needsUser(p, id, `It opens, but only ${best.passed} of its ${best.total} tests pass.`);
  if (step.next === 'stand-in') return void (await tasks.patch(id, { status: 'pending', step: 'waiting', brief: { ...task.brief, give_up: 'This screen could not be built yet.' } }));
  if (mustBeProven(p, task)) {
    const s = d.config.settings.tries;
    const tries = Object.fromEntries(Object.entries(task.tries).map(([f, n]) => [f, Math.min(n, s.per_fault - 1)])); // one more `done`, no more
    d.state.log({ kind: 'decision', result: 'ok', what: 'the strong model writes these tests once more', task: id, role: task.role, ...screensOf(task) });
    return void (await tasks.patch(id, { status: 'pending', step: 'waiting', tries, done_failures: Math.min(task.done_failures, s.per_task - 1) }, { strong: true, last_strong: true, used_before: task.used, handover: await handover(p, task) }));
  }
  if (await shortenTests(p, id)) return; // the tests that are right go in without the ones that are not
  return end(p, id, 'failed', why);
}

const PROVEN = ['money', 'permission', 'saved data'];
/** Tests about money, permission or saved data get one more try of the strong model before the app goes without them. */
function mustBeProven(p: Parts, task: TaskRecord): boolean {
  if (!['tests', 'journey-tests'].includes(task.kind) || task.change || task.brief.dispute || task.brief.answers || task.brief.last_strong) return false;
  if (!task.screen || !p.memory.model) return true; // the calls and the journeys: all of them save data or ask who may
  return p.d.checks.checklist(p.memory.model).some((row) => row.screen === task.screen && row.tags.some((tag) => PROVEN.includes(tag)));
}

/** Every final state, and `blocked`, gives its lease back (A5). A blocked task keeps its copy. */
export async function end(p: Parts, id: string, status: 'failed' | 'blocked' | 'cancelled', say: string, by?: 'dependency' | 'versions'): Promise<void> {
  const { d, tasks } = p;
  const ending = d.state.task(id);
  d.state.log({ kind: 'decision', result: 'fail', what: `task ${status}`, task: id, role: ending.role, ...screensOf(ending), why: say });
  if (status === 'blocked') {
    await tasks.patch(id, { status, step: 'blocked', holds_lease: false, brief: { ...d.state.task(id).brief, why: say, blocked_by: by ?? 'task' } });
    await d.state.leases.release(id);
    return;
  }
  await tasks.patch(id, { status, step: status, holds_lease: false, outcome: { kind: status, say, notes: null, commit: null } });
  await finish(p, id);
}

/** After a final state: lease back, processes closed, copy gone, whoever asked is told, repaired faults closed. */
export async function finish(p: Parts, id: string): Promise<void> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  const good = task.status === 'done';
  for (const f of d.state.faults()) {
    if (f.status === 'open' && ((task.brief.faults as string[] | undefined)?.includes(f.id) || task.tries[f.id] !== undefined)) await d.state.saveFault({ ...f, status: good ? 'fixed' : task.status === 'cancelled' ? f.status : goesWithout(task) ? 'dropped' : 'unfixed' });
  }
  for (const f of d.state.findings()) if ((task.brief.findings as string[] | undefined)?.includes(f.id) && f.status === 'open') await d.state.saveFinding({ ...f, status: good ? 'fixed' : 'kept' });
  if (task.role === 'shared-fixer') await d.requests.settle(task, good ? 'done' : 'failed', task.outcome?.notes ?? null, good ? d.state.build().shared_revision : null);
  if (task.change) await d.changes.settle(task);
  await d.state.leases.release(id);
  await d.trials.closeTask(id);
  // the editor's copy is the change copy: other tasks of the change still build on it
  const needed = task.change !== null && d.state.changes().some((c) => c.task === id && !['done', 'held', 'cancelled'].includes(c.status));
  if (task.copy && !needed) await d.workspace.removeCopy(task).catch((e: unknown) => d.state.log({ kind: 'error', result: 'fail', what: 'copy not removed', task: id, why: messageOf(e) }));
  if (bestTry(task)) await rm(join(d.paths.state, 'kept', id), { recursive: true, force: true });
  if (task.holds_lease || (task.copy && !needed)) await tasks.patch(id, { holds_lease: false, copy: needed ? task.copy : null });
}

/** The conductor's own way into the gate: work finished at a limit, placeholders, and what a crash left there. */
export async function submit(p: Parts, id: string): Promise<void> {
  const { d, tasks } = p;
  const verdict = await d.gate.submit(id);
  const task = d.state.task(id);
  if (verdict.verdict === 'pass') {
    const status = task.brief.placeholder ? 'placeholder' as const : 'done' as const;
    if (task.status !== status) await tasks.patch(id, { status, step: status, outcome: { kind: status, say: task.outcome?.say ?? verdict.text, notes: task.outcome?.notes ?? null, commit: verdict.commit } });
    return finish(p, id);
  }
  if (verdict.verdict === 'did-not-run') return end(p, id, 'blocked', verdict.text);
  if (task.brief.placeholder) return end(p, id, 'blocked', `Even the placeholder did not pass: ${verdict.text}`);
  if (verdict.conflict) return void (await tasks.patch(id, { status: 'pending', step: 'waiting' }, { as_is: undefined }));
  return next(p, id, verdict.text);
}

export function requireTask(p: Parts, id: string): TaskRecord {
  const task = p.d.state.tasks().find((t) => t.id === id);
  if (!task) throw new HarnessError('not_found', 'I do not know that piece of work.');
  return task;
}
export { lastRecorded };
