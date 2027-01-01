/** The one way into live/: takes finished tasks, judges them on the newest app, publishes what passes (design 4.12). */
import type { Gate, GateVerdict } from '../contracts/index.ts';
import { HarnessError, SerialQueue, messageOf, newId } from '../core/index.ts';
import { Baseline } from './baseline.ts';
import { formBatch } from './batch.ts';
import { EmptyAppsAhead } from './judge/empty-apps.ts';
import { Preview } from './preview.ts';
import { GateQueue } from './queue.ts';
import { recoverPublication } from './recover.ts';
import { restoreVersion } from './restore.ts';
import { moveTemplate } from './template.ts';
import { publish, sendBack, type Line } from './split.ts';
import { recordedCommit, verifyLive } from './steps/verify-live.ts';
import type { GateDeps } from './types.ts';
import { didNotRun } from './types.ts';

export type { GateDeps, Health, CrashPoint } from './types.ts';

const WITH_VERSIONS = new Set(['preview1', '6', '7', 'preview2']);
/** Whose work may share a batch (kinds.ts). */
const JOINS = new Set(['test-writer', 'screen', 'example', 'fixer']);
const READ_ERRORS_MS = 3000;
const FAULT_RETRIES = 2; // a machine fault while publishing: the same tasks go again this often before they are blocked
const FAULT_WAIT_MS = 1000;

export function createGate(d: GateDeps): Gate {
  const queue = new GateQueue();
  const preview = new Preview(d);
  const live = new Baseline(d);
  const ahead = new EmptyAppsAhead(d);
  const work = new SerialQueue(); // batches, restores and preview starts never overlap
  const { batch_max, batch_wait_s, max_wait_s } = d.config.settings.gate;
  const faulted = new Map<string, number>(); // task -> machine faults in a row
  let busy = false;
  let stopped = '';
  let timer: AbortController | null = null;
  let watching: AbortController | null = null;

  const line: Line = {
    d, queue, preview, live,
    async stop(why) {
      if (stopped) return; // said once
      stopped = why;
      await d.state.saveBuild({ status: 'needs_user', paused_because: why });
      await d.state.say({ from: 'harness', text: `I stopped: ${why}` });
      d.state.log({ kind: 'gate', result: 'fail', why });
    },
  };

  /** Held tasks go on when live moved or the fault was closed; an unfixed fault blocks them, so nothing waits for ever. */
  async function letGo(): Promise<void> {
    if (!queue.heldTasks().length) return;
    const head = await d.workspace.head(d.paths.live);
    const open = new Map(d.state.faults().map((f) => [f.id, f.status]));
    for (const { task, hold } of queue.heldTasks()) {
      if (open.get(hold.fault) === 'unfixed') await sendBack(line, d.state.task(task), didNotRun('The published app itself does not build, and that was not repaired.'));
    }
    queue.releaseHolds((h) => h.live === head && open.get(h.fault) === 'open');
  }

  async function next(): Promise<void> {
    await preview.readErrors();
    await letGo();
    for (const w of queue.ready((id) => d.state.task(id))) { // cancelled or stopped while it waited
      if (w.task.status !== 'publishing') queue.settle(w.task.id, { verdict: 'did-not-run', text: 'did-not-run: the task was stopped before it was published.', faults: [], commit: null });
    }
    // what is sent in already stands at 'publishing'; who writes a shared part goes alone, so nobody waits for that one
    const more = d.state.tasks().some((t) => t.status === 'running' && t.change === null && JOINS.has(t.role));
    const choice = formBatch(queue.ready((id) => d.state.task(id)), d.clock.ms(),
      { max: batch_max, fillMs: batch_wait_s * 1000, maxWaitMs: max_wait_s * 1000 }, (a, b) => d.state.leases.overlaps(a, b), more);
    if (choice.kind === 'wait') wakeIn(choice.ms);
    if (choice.kind !== 'go') return ahead.start(); // not awaited: the gate is free for the next batch
    // the head start gives way: a web bundle waits for the one before it, and new shared work makes it useless anyway
    if (choice.batch.some((t) => t.role !== 'test-writer')) await ahead.stop();
    const ids = choice.batch.map((t) => t.id);
    // the last time each goes alone: a fault that one task causes blocks that one only
    const alone = ids.some((id) => (faulted.get(id) ?? 0) >= FAULT_RETRIES);
    for (const batch of alone ? choice.batch.map((t) => [t]) : [choice.batch]) {
      if (stopped) break;
      try {
        await publish(line, batch);
      } catch (error) {
        await afterFault(batch.map((t) => t.id), error);
      }
    }
    for (const id of ids) if (!queue.has(id)) faulted.delete(id);
    await live.drop();
    if (!stopped) setImmediate(tick);
  }

  /** The machine failed, not the work: what was half published is finished or undone, and the tasks stay in the queue. */
  async function afterFault(ids: string[], error: unknown): Promise<void> {
    d.state.log({ kind: 'error', result: 'fail', tasks: ids, why: messageOf(error) });
    await recoverPublication(d, preview).catch((e: unknown) => d.state.log({ kind: 'error', result: 'fail', what: 'half a publication was not put right', tasks: ids, why: messageOf(e) }));
    let most = 0;
    for (const id of ids.filter((x) => queue.has(x))) {
      const task = d.state.task(id);
      if (task.status === 'done' || task.status === 'placeholder') {
        queue.settle(id, { verdict: 'pass', text: 'published.', faults: [], commit: task.outcome?.commit ?? null });
        continue;
      }
      if (task.status !== 'publishing') continue; // stopped meanwhile: the next round tells its worker
      const n = (faulted.get(id) ?? 0) + 1;
      faulted.set(id, n);
      if (n > FAULT_RETRIES) await sendBack(line, task, didNotRun(`harness: ${messageOf(error)}`));
      else most = Math.max(most, n);
    }
    if (most) await d.clock.sleep(FAULT_WAIT_MS * most);
  }

  function wakeIn(ms: number): void {
    timer?.abort();
    const mine = (timer = new AbortController());
    d.clock.sleep(ms, mine.signal).then(tick, () => {});
  }

  function tick(): void {
    if (busy || stopped) return;
    busy = true;
    work.run(next).catch((error: unknown) => d.state.log({ kind: 'error', result: 'fail', why: messageOf(error) })).finally(() => (busy = false));
  }

  /** While the preview runs its error lines are read, not only when a batch is judged (design 4.13). */
  function watchPreview(): void {
    watching?.abort();
    const mine = (watching = new AbortController());
    const read = (): Promise<void> => work.run(() => preview.readErrors())
      .catch((error: unknown) => d.state.log({ kind: 'error', result: 'fail', what: 'preview errors not read', why: messageOf(error) }));
    void (async () => {
      while (!mine.signal.aborted) {
        await d.clock.sleep(READ_ERRORS_MS, mine.signal);
        await read();
      }
    })().catch(() => {}); // the preview was stopped
  }

  return {
    submit(task): Promise<GateVerdict> {
      const answer = queue.add(task, d.clock.ms());
      setImmediate(tick);
      return answer;
    },
    tick,
    idle: () => !busy && (queue.length === 0 || stopped !== ''),
    queueLength: () => queue.length,
    recover: () => work.run(async () => {
      for (const id of await recoverPublication(d, preview)) void queue.add(id, d.clock.ms(), false);
      stopped = '';
    }),
    restore: (version, data) => work.run(() => restoreVersion(d, preview, version, data)),
    moveTemplate: () => work.run(() => moveTemplate(d, preview, live)),
    startPreview: () => work.run(async () => {
      const checked = await verifyLive(d);
      if (!checked.ok) throw new HarnessError('live_changed', checked.why);
      const { app_version, phase } = d.state.build();
      if (app_version === 'v0' && WITH_VERSIONS.has(phase)) {
        await d.workspace.tag(d.paths.live, 'v1', checked.commit);
        await d.state.addPublication({
          id: newId('pub'), state: 'recorded', tasks: [], commit: checked.commit, previous_commit: recordedCommit(d.state) ?? checked.commit,
          revision: null, app_version: 'v1', at: d.clock.now().toISOString(), why: 'first preview',
        });
        await preview.adopt('v0', 'v1');
        await d.state.saveBuild({ app_version: 'v1' });
      }
      const started = await preview.start(checked.commit);
      watchPreview();
      return started;
    }),
    stopPreview: async () => {
      watching?.abort();
      await ahead.stop();
      await work.run(() => preview.stop());
    },
  };
}
