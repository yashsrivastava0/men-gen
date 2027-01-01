/**
 * Type checking on threads of its own (S5): it takes seconds of processor time, and on the main thread every
 * worker, stream and trial stood still while it ran. A copy always goes to the same thread, which is warm on it.
 */
import { Worker } from 'node:worker_threads';
import { isSmallMachine, sha256 } from '../../core/index.ts';
import type { TypeResult } from './types.ts';

const THREADS = isSmallMachine() ? 1 : 2; // each keeps 1 to 1.6 GB

interface Thread { worker: Worker; waiting: Map<number, (result: TypeResult) => void> }

export class TypeThreads {
  private readonly template: string;
  private readonly threads = new Map<number, Thread>();
  private asked = 0;
  constructor(template: string) { this.template = template; }

  run(appDir: string, about: string[] | null): Promise<TypeResult> {
    const slot = parseInt(sha256(appDir).slice(0, 4), 16) % THREADS;
    const thread = this.threads.get(slot) ?? this.start(slot);
    const id = (this.asked += 1);
    thread.worker.ref(); // the program stays open while an answer is due, and no longer
    return new Promise((resolve) => {
      thread.waiting.set(id, resolve);
      thread.worker.postMessage({ id, appDir, about });
    });
  }

  private start(slot: number): Thread {
    const worker = new Worker(new URL('./types-worker.ts', import.meta.url), { workerData: { template: this.template }, resourceLimits: { maxOldGenerationSizeMb: 4096 } });
    const thread: Thread = { worker, waiting: new Map() };
    this.threads.set(slot, thread);
    const answer = (id: number, result: TypeResult): void => {
      thread.waiting.get(id)?.(result);
      thread.waiting.delete(id);
      if (thread.waiting.size === 0) worker.unref();
    };
    // a thread that dies answers everyone with "did not run"; the next call starts a new one
    const died = (why: string): void => {
      if (this.threads.get(slot) === thread) this.threads.delete(slot);
      for (const id of [...thread.waiting.keys()]) answer(id, { why: `the type checker stopped: ${why}` });
    };
    worker.on('message', ({ id, result }: { id: number; result: TypeResult }) => answer(id, result));
    worker.on('error', (error) => died(error.message));
    worker.on('exit', (code) => died(`code ${code}`));
    return thread;
  }
}
