/** Closing a harness: every step runs, in order, also when one before it failed or hangs. */
import type { Runner, WorkerHandle } from '../contracts/index.ts';
import { HarnessError, messageOf } from '../core/index.ts';

export interface CloseStep { name: string; run: () => Promise<unknown> }
const STEP_LIMIT_MS = 20_000;

/** Runs the steps one after another and names every one that failed at the end. */
export async function closeInOrder(steps: CloseStep[], limitMs = STEP_LIMIT_MS): Promise<void> {
  const failed: string[] = [];
  for (const step of steps) {
    let timer: NodeJS.Timeout | undefined;
    const limit = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new HarnessError('timeout', `not finished after ${limitMs / 1000} s`)), limitMs);
    });
    try {
      await Promise.race([step.run(), limit]);
    } catch (error) {
      failed.push(`${step.name}: ${messageOf(error)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  if (failed.length) throw new HarnessError('close_failed', `The harness closed, but not cleanly. ${failed.join('; ')}`);
}

export interface TrackedRunner extends Runner { stopAll(): Promise<void>; running(): number }

/** The runner of the contract cannot say who is running; closing needs to know, so every handle is kept until it ends. */
export function trackRunner(runner: Runner): TrackedRunner {
  const open = new Set<WorkerHandle>();
  let closed = false;
  return {
    run(spec) {
      if (closed) throw new HarnessError('harness', 'The harness is closing. No new worker starts.');
      const handle = runner.run(spec);
      open.add(handle);
      const drop = () => open.delete(handle);
      handle.result.then(drop, drop);
      return handle;
    },
    async stopAll() {
      closed = true;
      await Promise.all([...open].map((handle) => handle.stop()));
    },
    running: () => open.size,
  };
}
