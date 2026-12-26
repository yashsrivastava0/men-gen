import { describe, expect, it } from 'vitest';
import { closeInOrder, trackRunner } from '../../../src/compose/close.ts';
import type { WorkerResult, WorkerSpec } from '../../../src/contracts/index.ts';

describe('closing', () => {
  it('runs every step in order although one fails and one hangs, and names both', async () => {
    const ran: string[] = [];
    const steps = [
      { name: 'workers', run: async () => { ran.push('workers'); throw new Error('stuck worker'); } },
      { name: 'trials', run: () => { ran.push('trials'); return new Promise(() => {}); } },
      { name: 'lock', run: async () => { ran.push('lock'); } },
    ];
    await expect(closeInOrder(steps, 20)).rejects.toThrow(/workers: stuck worker; trials: not finished/);
    expect(ran).toEqual(['workers', 'trials', 'lock']);
  });

  it('stops the workers that still run, and starts no new one', async () => {
    let stopped = 0;
    const done: ((r: WorkerResult) => void)[] = [];
    const runner = trackRunner({
      run: () => ({ conversation: 'c', pause() {}, stop: async () => { stopped += 1; }, result: new Promise((resolve) => done.push(resolve)) }),
    });
    runner.run({} as WorkerSpec);
    runner.run({} as WorkerSpec);
    done[0]!({} as WorkerResult);
    await new Promise((r) => setImmediate(r));
    expect(runner.running()).toBe(1);
    await runner.stopAll();
    expect(stopped).toBe(1);
    expect(() => runner.run({} as WorkerSpec)).toThrow('closing');
  });
});
