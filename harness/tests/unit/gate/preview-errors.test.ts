/** Errors of the running preview open faults while the app is being used, not only when a batch is judged (design 4.13, requirement 12). */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { createGate, type GateDeps } from '../../../src/gate/index.ts';
import { world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git: slow when the machine is busy

let w: World;
beforeEach(async () => { w = await world(); });
afterEach(async () => { await w.clean(); });

describe('the running preview', () => {
  test('an error line opens a fault with no batch at all, and the watching ends with the preview', async () => {
    const clock = new FakeClock();
    const lines: string[] = [];
    const serve = async (app: { dir: string }) => ({ url: app.dir, port: 1, stop: async () => {}, logs: () => lines, errors: () => lines });
    const gate = createGate({ ...w.deps, clock, trials: { ...w.deps.trials, serve } as unknown as GateDeps['trials'] });
    /** real time for the file work, fake time for the watching */
    const pass = async (): Promise<void> => {
      for (let i = 0; i < 10; i += 1) {
        await clock.advance(1000);
        await new Promise((r) => setTimeout(r, 2));
      }
    };
    await gate.startPreview();
    lines.push(JSON.stringify({ level: 'info', event: 'screen_broken', screen: 'SCR-2', error: 'TypeError: nothing to read' }));
    await pass();
    expect(w.mem.faults.map((f) => [f.screen, f.status])).toEqual([['SCR-2', 'open']]);
    expect(gate.queueLength()).toBe(0);

    await gate.stopPreview();
    lines.push(JSON.stringify({ level: 'error', screen: 'SCR-3', error: 'crash' }));
    await pass();
    expect(w.mem.faults).toHaveLength(1);
  });
});
