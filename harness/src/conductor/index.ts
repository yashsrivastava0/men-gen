/** The conductor: decides who works, when, on which files, and when to stop. It writes no code and calls no model (design 4). */
import type { Conductor, UserAction } from '../contracts/index.ts';
import { holdSleep, messageOf } from '../core/index.ts';
import { act } from './actions.ts';
import { readBudget } from './budget.ts';
import { decide } from './decide/index.ts';
import type { ConductorDeps } from './deps.ts';
import { perform } from './effects/index.ts';
import { startPreview } from './effects/skeleton.ts';
import { Flights } from './flights.ts';
import { Inbox, type Happening } from './inbox.ts';
import { look, refresh } from './look.ts';
import { lastRecorded, newMemory, type Parts } from './parts.ts';
import { checkBuilder } from './moved.ts';
import { recover } from './recovery.ts';
import { takeSnapshot } from './snapshot.ts';
import { Tasks } from './tasks.ts';
import { afterWorker } from './worker.ts';

export type { BackendPart, ConductorDeps } from './deps.ts';

const TICK_MS = 1000;
const ROUNDS_MAX = 200; // decide, act, look again: far more than any honest plan needs

export function createConductor(d: ConductorDeps): Conductor {
  const p: Parts = { d, tasks: new Tasks(d.state, d.clock, d.roleOf), flights: new Flights(d.state), inbox: new Inbox(), memory: newMemory() };
  let lock: { release(): Promise<void> } | null = null;
  let ready: Promise<void> | null = null;
  let loop: Promise<void> | null = null;
  let resumeWanted = false;

  // the preview is tried while nothing is built: an error there is new work, so the loop is woken (design 4.13)
  d.state.subscribe((e) => { if (e.type === 'fault.opened') p.inbox.push({ is: 'tick' }); });

  async function prepare(): Promise<void> {
    lock = await d.state.lock();
    readBudget(d.config, d.state);
    await recover(p, resumeWanted);
    await checkBuilder(p);
    await refresh(p);
    if (lastRecorded(d)) await startPreview(p);
  }

  async function apply(h: Happening): Promise<void> {
    if (h.is === 'worker') await afterWorker(p, h.task, h.attempt, h.result);
    if (h.is === 'job') {
      p.memory.jobs.delete(h.key);
      p.memory.lastRun[h.key] = d.clock.now().getTime();
      if (h.result.ok) delete p.memory.jobFailures[h.key];
      else {
        const times = (p.memory.jobFailures[h.key]?.times ?? 0) + 1;
        p.memory.jobFailures[h.key] = { times, ran: h.result.ran, say: h.result.say };
        d.state.log({ kind: 'decision', result: h.result.ran ? 'fail' : 'did-not-run', what: h.key, why: h.result.say });
      }
    }
    if (h.is === 'user') await act(p, h.action).then(h.answer, (e: unknown) => h.answer({ ok: false, say: messageOf(e) }));
  }

  /** Decides until nothing new follows from the state. */
  async function settle(): Promise<void> {
    for (let round = 0; round < ROUNDS_MAX; round += 1) {
      await refresh(p);
      const v = look(p);
      let changed = false;
      for (const a of decide(v, d.clock.now().getTime())) changed = (await perform(p, v, a)) || changed;
      if (!changed) return;
    }
    d.state.log({ kind: 'error', result: 'fail', what: 'the plan never came to rest' });
  }

  /** An idle gate with a queue has stopped itself and waits for a person. */
  const gateStopped = (): boolean => d.gate.idle() && d.gate.queueLength() > 0;
  const busy = (): boolean => p.memory.jobs.size > 0 || !d.gate.idle() || (!gateStopped() && (p.flights.active > 0 || p.memory.submitted.size > 0));

  /** Nothing runs. Does something only wait for the clock: an outage, a stagger, the next run of a job? */
  function waitsForTime(): boolean {
    if (d.state.build().status !== 'running') return false;
    const now = d.clock.now().getTime();
    const m = p.memory;
    const s = d.config.settings.fanout;
    return (m.outage !== null && now < m.outage.until) || Object.values(m.lastRun).some((at) => now - at <= TICK_MS)
      || Object.values(m.fronts).some((f) => now - f.last <= (f.warmed ? s.stagger_s : s.warm_timeout_s) * 1000);
  }

  async function run(): Promise<void> {
    for (;;) {
      for (let h = p.inbox.next(); h; h = p.inbox.next()) await apply(h);
      const wasBusy = busy(); // what ended while the plan was made may have been what it waited for: it is made once more
      await settle();
      if (!p.inbox.empty) continue;
      if (!wasBusy && !busy() && !waitsForTime()) return rest();
      const timer = new AbortController();
      const came = p.inbox.arrival();
      await Promise.race([came.promise, d.clock.sleep(TICK_MS, timer.signal).catch(() => {})]);
      timer.abort();
      came.cancel();
    }
  }

  async function rest(): Promise<void> {
    const b = d.state.build();
    if (b.status === 'stopping') {
      await d.processes.killAll();
      await d.state.saveBuild({ status: 'stopped' });
    } else if (b.status === 'running') {
      const open = d.state.questions().find((q) => q.answer === null);
      let why = open?.text ?? 'Tell me what to change, or build the backend.';
      if (!open && !['preview1', '6', 'preview2'].includes(b.phase)) { // the deadlock guard: never silently
        const left = d.state.tasks().filter((t) => t.status === 'pending').map((t) => t.title);
        d.state.log({ kind: 'error', result: 'fail', what: 'nothing can start', left });
        why = `Nothing can go on by itself${left.length ? `. Waiting: ${left.slice(0, 5).join(', ')}` : ''}.`;
      }
      await d.state.saveBuild({ status: 'needs_user', paused_because: why });
    }
    await d.state.flush();
    if (d.state.build().status === 'stopped') {
      await lock?.release();
      lock = null;
      ready = null;
    }
  }

  const broke = (e: unknown): void => d.state.log({ kind: 'error', result: 'fail', what: 'the conductor broke', why: messageOf(e) });

  /** The computer does not sleep while a build is at work (design 4.14). */
  async function awake(): Promise<void> {
    const release = (d.holdSleep ?? holdSleep)();
    try {
      await run();
    } finally {
      release();
    }
  }

  function go(): Promise<void> {
    loop ??= awake().finally(() => {
      loop = null;
      if (!p.inbox.empty) void go().catch(broke);
    });
    return loop;
  }
  p.inbox.onArrival = () => { if (!loop && ready) void ready.then(go).catch(broke); };

  return {
    async start() {
      ready ??= prepare();
      await ready;
      resumeWanted = false;
      return go();
    },
    act(action: UserAction) {
      if (!ready) { // before `start` only a resume and the operator's move-over make sense, and recovery comes first
        if (action.do === 'move-over') { // the command line says it here; what moved is known only after recovery
          ready = prepare();
          return ready.then(() => act(p, action));
        }
        if (action.do !== 'resume') return Promise.resolve({ ok: false, say: 'The builder is not running yet.' });
        resumeWanted = true;
        return Promise.resolve({ ok: true, say: 'Going on.' });
      }
      return new Promise((resolve) => {
        p.inbox.push({ is: 'user', action, answer: resolve });
      });
    },
    snapshot: () => takeSnapshot(p),
    onlyChecks: () => d.state.build().status === 'paused' && !d.state.tasks().some((t) => t.status === 'running' || t.status === 'waiting')
      && !['requests', 'changes'].some((key) => p.memory.jobs.has(key)) && ['recorded', 'rolled_back', undefined].includes(d.state.publications().at(-1)?.state),
  };
}
