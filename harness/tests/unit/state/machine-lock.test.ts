/**
 * The machine runs only `machine.builds_max` builds at once (design 4.1, "One lock for each build"; START-HERE D16).
 * The places are held by the operating system like the build's own lock, so a dead process gives its place back.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { composeHarness } from '../../../src/compose/index.ts';
import { HARNESS_ROOT, isHeld, newId, systemClock, takePlace, waitForPlace, type Held } from '../../../src/core/index.ts';
import { takeBuildSlot } from '../../../src/state/lock.ts';

const before = process.env.MDE_BUILD_SLOTS;
let dir = '';
beforeAll(async () => {
  process.env.MDE_BUILD_SLOTS = `machine-lock-test-${process.pid}`; // a real build on this computer is not in the way
  dir = await mkdtemp(join(tmpdir(), 'machine-lock-'));
});
afterAll(async () => {
  if (before === undefined) delete process.env.MDE_BUILD_SLOTS; else process.env.MDE_BUILD_SLOTS = before;
  await rm(dir, { recursive: true, force: true });
});

const refused = { code: 'locked', message: expect.stringContaining('machine.builds_max') };

describe('the places of the machine', () => {
  it('gives as many as builds_max says, and the next one when a place is given back', async () => {
    const first = await takeBuildSlot(2, systemClock);
    const second = await takeBuildSlot(2, systemClock);
    await expect(takeBuildSlot(2, systemClock)).rejects.toMatchObject(refused);
    await first.release();
    const third = await takeBuildSlot(2, systemClock);
    await second.release();
    await third.release();
  });

  it('a killed process leaves its place free', async () => {
    const code = `import { takeBuildSlot } from ${JSON.stringify(join(HARNESS_ROOT, 'src/state/lock.ts'))}; import { systemClock } from ${JSON.stringify(join(HARNESS_ROOT, 'src/core/index.ts'))};
      await takeBuildSlot(1, systemClock); console.log('got'); setInterval(() => {}, 1000);`;
    const child = spawn(process.execPath, ['--input-type=module', '-e', code], { stdio: ['ignore', 'pipe', 'inherit'] });
    try {
      await new Promise<void>((resolve, reject) => { child.stdout.once('data', () => resolve()); child.once('exit', (status) => reject(new Error(`ended with ${status}`))); });
      await expect(takeBuildSlot(1, systemClock)).rejects.toMatchObject({ code: 'locked', message: expect.stringContaining(String(child.pid)) });
    } finally {
      const gone = new Promise((resolve) => child.once('exit', resolve));
      child.kill('SIGKILL');
      await gone;
    }
    await (await takeBuildSlot(1, systemClock)).release();
  }, 30_000);

  it('a composed harness takes one before it builds, and gives it back when it closes', async () => {
    const compose = () => composeHarness({ buildsDir: dir, app: 'second', env: { LLM_MODE: 'practice' } });
    const first = await compose();
    const at = new Date().toISOString();
    await first.state.saveBuild({
      id: newId('bld'), app: 'second', name: 'Second', phase: '4', status: 'needs_user', paused_because: null, book_dir: join(dir, 'no-book'), book_hash: 'x',
      app_version: 'v0', shared_revision: 0, answers: { country: 'DE', currency: 'EUR' }, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory',
      versions: { harness: '0.0.1', runtime: 'x', template: 'x', node: process.versions.node }, created: at, updated: at,
    });
    const other = await takeBuildSlot(1, systemClock); // another app is being built
    try {
      await expect(first.conductor.start()).rejects.toMatchObject(refused);
    } finally {
      await other.release();
      await first.close();
    }
    const second = await compose();
    await second.conductor.start(); // nothing to do until the user answers, so it comes back, still holding the place
    await expect(takeBuildSlot(1, systemClock)).rejects.toMatchObject(refused);
    await second.close();
    await (await takeBuildSlot(1, systemClock)).release();
  }, 60_000);

  it('a job that waits is told once who is in the way, and runs as soon as the place is free', async () => {
    const set = `machine-wait-test-${process.pid}`;
    const first = (await takePlace(set, 1, new Date(), 'the first job')) as Held;
    const told: string[] = [];
    let isIn = false;
    const second = waitForPlace(set, 1, { lookAgainMs: 20, onWait: (holder) => told.push(holder.say) }).then((held) => { isIn = true; return held; });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(isIn).toBe(false);
    await first.release();
    await (await second).release();
    expect(told).toEqual([expect.stringMatching(new RegExp(`process ${process.pid}, since .* \\(the first job\\)`))]);
  });

  it('a job that is stopped while it waits lets go', async () => {
    const set = `machine-stop-test-${process.pid}`;
    const first = (await takePlace(set, 1, new Date())) as Held;
    const stop = new AbortController();
    const second = waitForPlace(set, 1, { signal: stop.signal, lookAgainMs: 20 });
    stop.abort();
    await expect(second).rejects.toThrow();
    await first.release();
    const again = await takePlace(set, 1, new Date());
    expect(isHeld(again)).toBe(true);
    await (again as Held).release();
  });
});
