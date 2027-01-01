/** Errors of the running preview open faults while the app is being used, not only when a batch is judged (design 4.13, requirement 12). */
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { createGate, type GateDeps } from '../../../src/gate/index.ts';
import { all, git, world, type World } from './world.ts';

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

  test('a server that stopped answering is not handed out again: a new one is started', async () => {
    const dead = new Set<string>();
    let started = 0;
    const serve = async () => ({ url: `http://127.0.0.1:${(started += 1)}`, port: started, stop: async () => {}, logs: () => [], errors: () => [] });
    const health = async (url: string) => (dead.has(url) ? null : { ok: true });
    const gate = createGate({ ...w.deps, clock: new FakeClock(), health, trials: { ...w.deps.trials, serve } as unknown as GateDeps['trials'] });
    const first = await gate.startPreview();
    expect(await gate.startPreview()).toEqual(first); // one that answers is kept
    dead.add(first.url); // the watch gave up restarting it
    expect((await gate.startPreview()).url).not.toBe(first.url);
    await gate.stopPreview();
  });

  test('a preview that does not start, and does not come back either, costs one try and not the whole build', async () => {
    let broken = false;
    const serve = async (app: { dir: string }) => {
      if (broken) throw new Error('The app server did not start');
      return { url: app.dir, port: 1, stop: async () => {}, logs: () => [], errors: () => [] };
    };
    const probe = async (point: string) => { if (point === 'committed') broken = true; };
    const gate = createGate({ ...w.deps, probe, trials: { ...w.deps.trials, serve } as unknown as GateDeps['trials'] });
    await gate.startPreview();
    expect((await all({ ...w, gate }, [await w.screenTask('SCR-2', 'works')])).map((v) => v.verdict)).toEqual(['fail']);
    expect(w.mem.pubs.at(-1)).toMatchObject({ state: 'rolled_back', commit: await git(w.paths.live, 'rev-parse', 'HEAD') });
    Object.assign(w.deps, { probe: undefined });
    broken = false;
    const again = createGate({ ...w.deps, trials: { ...w.deps.trials, serve } as unknown as GateDeps['trials'] });
    expect((await all({ ...w, gate: again }, [await w.screenTask('SCR-3', 'works')])).map((v) => v.verdict)).toEqual(['pass']);
  });

  test('the check before a version counts never copies the running server\'s lock on the data folder', async () => {
    const trial: string[][] = [];
    const serve = async (app: { dir: string }, o: { dataDir: string }) => {
      await mkdir(o.dataDir, { recursive: true });
      if (o.dataDir.includes('gate-verify')) trial.push(await readdir(o.dataDir));
      else await writeFile(join(o.dataDir, 'store.lock'), String(process.pid)); // as the app server does with the memory store
      return { url: app.dir, port: 1, stop: async () => {}, logs: () => [], errors: () => [] };
    };
    const gate = createGate({ ...w.deps, trials: { ...w.deps.trials, serve } as unknown as GateDeps['trials'] });
    Object.assign(w.mem.build, { phase: '6', app_version: 'v1' });
    await gate.startPreview();
    await writeFile(join(w.paths.data, 'v1', 'store.json'), '{}');
    expect((await all({ ...w, gate }, [await w.screenTask('SCR-2', 'works')])).map((v) => v.verdict)).toEqual(['pass']);
    expect(trial).toEqual([['store.json']]);
    await gate.stopPreview();
  });
});
