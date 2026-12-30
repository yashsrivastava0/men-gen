/** Child processes have a memory limit as well as a time limit (design 5.6, decision 11). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Processes } from '../../../src/contracts/index.ts';
import { createProcesses } from '../../../src/workspace/index.ts';
import { newBuild, put } from './setup.ts';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 60_000 }); // real processes, also on a busy machine

let b: Awaited<ReturnType<typeof newBuild>>;
let p: Processes;
beforeEach(async () => { b = await newBuild(); await put(b.paths.work, { 't/a.txt': 'a' }); p = createProcesses(b.paths, { memoryMb: 300 }); });
afterEach(async () => { await p.killAll(); await b.remove(); });
const cwd = () => b.paths.work + '/t';
const lives = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const gone = async (pid: number) => { for (let i = 0; i < 60 && lives(pid); i += 1) await new Promise((r) => setTimeout(r, 50)); return !lives(pid); };

/** Holds this much (the pages are written, so they are really used), says its number, and stays. */
const hold = (mb: number, stayMs = 20_000) => `console.log(process.pid); globalThis.kept = Buffer.alloc(${mb} * 1024 * 1024, 1); setTimeout(() => {}, ${stayMs});`;
const node = (code: string) => [process.execPath, '-e', code];

describe('the memory limit', () => {
  it('stops a command that uses more, and says why', async () => {
    const r = await p.run(node(hold(500)), { cwd: cwd() });
    expect([r.code, r.timedOut, r.stderr.split('\n')[0]]).toEqual([null, false, 'error memory: stopped, it used more than 300 MB of memory. Use less at once.']);
    expect(r.ms).toBeLessThan(15_000); // long before it would end by itself
  });
  it('counts what the whole process group holds, and ends all of it', async () => {
    const script = `const { spawn } = require('node:child_process'); const c = ${JSON.stringify(hold(180))};
      for (let i = 0; i < 2; i++) spawn(process.execPath, ['-e', c], { stdio: 'inherit' }); setTimeout(() => {}, 20000);`;
    const child = await p.start('two-holders', node(script), { cwd: cwd() });
    const code = await child.exited;
    expect([code, child.output()]).toEqual([null, expect.stringContaining('more than 300 MB of memory')]);
    const pids = child.output().split('\n').map(Number).filter((n) => n > 0);
    expect(pids.length).toBeGreaterThan(0);
    for (const pid of pids) expect(await gone(pid)).toBe(true);
  });
  it('leaves a command under the limit alone', async () => {
    const r = await p.run(node(hold(60, 1500)), { cwd: cwd() });
    expect([r.code, r.timedOut, r.stderr]).toEqual([0, false, '']);
  });
});
