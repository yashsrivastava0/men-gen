/** The checks of this computer that need more than one look: free memory (M3), the build lock (M4), the bare template (M6). */
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BuildPaths } from '../../../src/contracts/index.ts';
import { buildPaths, exists, systemClock } from '../../../src/core/index.ts';
import { runIntake, type Machine } from '../../../src/intake/index.ts';
import { lockHeld } from '../../../src/intake/checks/lock.ts';
import { availableMemoryGb, fromMeminfo, fromVmStat } from '../../../src/intake/checks/memory.ts';
import { buildBareTemplate, checkTemplate, type TemplateBuild } from '../../../src/intake/checks/template.ts';
import { takeLock } from '../../../src/state/lock.ts';
import { config, machine } from './fakes.ts';

const BOX = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');

let temp = '';
beforeAll(async () => { temp = await mkdtemp(join(tmpdir(), 'machine-')); });
afterAll(() => rm(temp, { recursive: true, force: true }));

let apps = 0;
const report = async (m: Partial<Machine>, paths = buildPaths(temp, `app-${apps += 1}`)) =>
  (await runIntake({ bookDir: BOX, paths, config, answers: { country: null, currency: null }, allowUnverifiedHash: true }, { ...machine, ...m })).report;

describe('free memory (M3)', () => {
  it('is read from what Linux and macOS print, and is unknown from anything else', () => {
    expect(fromMeminfo('MemTotal: 16000000 kB\nMemFree: 100 kB\nMemAvailable:    8000000 kB\n')).toBeCloseTo(8.19, 1);
    const vm = 'Mach Virtual Memory Statistics: (page size of 16384 bytes)\nPages free:     1000.\nPages active:   9.\nPages inactive: 200000.\nPages speculative: 100.\n';
    expect(fromVmStat(vm)).toBeCloseTo((201_100 * 16_384) / 1e9, 3);
    expect(fromMeminfo('')).toBeNull();
    expect(fromVmStat('Pages free: 3.')).toBeNull();
  });
  it.runIf(process.platform === 'linux' || process.platform === 'darwin')('is measured on this computer', async () => {
    expect(await availableMemoryGb()).toBeGreaterThan(0);
  });
  it('little memory warns and does not block; unknown memory is not a pass', async () => {
    const low = await report({ freeMemoryGb: async () => 0.8 });
    expect(low.result).toBe('ready');
    expect(low.warnings.find((w) => w.id === 'M3')).toMatchObject({ verdict: 'fail', places: ['0.8 GB can be had'] });
    expect((await report({ freeMemoryGb: async () => null })).warnings.find((w) => w.id === 'M3')?.verdict).toBe('did-not-run');
  });
});

describe('the build lock (M4)', () => {
  const other = '{"pid":1,"started":"2026-01-01T00:00:00Z","token":"x"}\n';

  it('tries the lock that state takes: held by another blocks, our own and a left-over file do not', async () => {
    const paths = buildPaths(temp, 'locked');
    expect(await lockHeld(paths.state)).toBe(false); // never locked
    const held = await takeLock(paths.state, systemClock);
    expect(await lockHeld(paths.state)).toBe(false); // this process holds it: phase 0 inside a build
    await writeFile(join(paths.state, 'lock'), other); // as if the holder were another process
    expect(await lockHeld(paths.state)).toBe(true);
    const busy = await report({ lockHeld }, paths);
    expect(busy.blockers.map((b) => b.id)).toEqual(['M4']);
    await held.release();
    await writeFile(join(paths.state, 'lock'), other); // a process that was killed leaves its text
    expect(await lockHeld(paths.state)).toBe(false);
  });
  it('a lock that cannot be tried is never a pass', async () => {
    expect((await report({ lockHeld: async () => { throw new Error('no rights'); } })).blockers).toMatchObject([{ id: 'M4', verdict: 'did-not-run' }]);
    expect((await report({ lockHeld: async () => null })).info.find((i) => i.id === 'M4' && i.verdict === 'did-not-run')).toBeDefined();
  });
});

/** A harness folder with a template of two files and an `expo` that is a shell script, so no real export runs. */
async function withExpo(script: (seen: string) => string): Promise<{ paths: BuildPaths; seen: string; root: string }> {
  const root = await mkdtemp(join(temp, 'harness-'));
  const paths = buildPaths(join(root, 'builds'), 'app', root);
  const seen = join(root, 'seen');
  await mkdir(join(paths.libraries, '.bin'), { recursive: true });
  await mkdir(seen);
  await writeFile(join(paths.template, 'global.css'), 'body {}\n');
  await writeFile(join(paths.libraries, '.bin', 'expo'), `#!/bin/sh\n${script(seen)}\n`);
  await chmod(join(paths.libraries, '.bin', 'expo'), 0o755);
  return { paths, seen, root };
}

describe('the bare template (M6)', () => {
  it('exports a copy with one page, with no variable of this process, and removes the copy', async () => {
    const { paths, seen } = await withExpo((out) => `env > '${out}/env'; pwd > '${out}/cwd'; echo "$@" > '${out}/args'; cat app/index.tsx global.css > '${out}/files'\nmkdir -p .out/web && echo ok > .out/web/index.html`);
    process.env['HARNESS_TEST_SECRET'] = 'not-for-children';
    try {
      expect(await buildBareTemplate(paths)).toEqual({ ran: true, ok: true, said: [] });
    } finally {
      delete process.env['HARNESS_TEST_SECRET'];
    }
    expect(await readFile(join(seen, 'env'), 'utf8')).not.toContain('not-for-children');
    expect(await readFile(join(seen, 'env'), 'utf8')).toContain('EXPO_OFFLINE=1');
    expect(await readFile(join(seen, 'args'), 'utf8')).toContain('export --platform web');
    expect(await readFile(join(seen, 'files'), 'utf8')).toMatch(/import '\.\.\/global\.css'[\s\S]*body \{\}/);
    expect(await exists((await readFile(join(seen, 'cwd'), 'utf8')).trim())).toBe(false);
  });

  it('gives the last lines of a failed export; a slow one and a missing expo did not run', async () => {
    const broken = await withExpo(() => 'echo "Error: Unable to resolve module nowhere" >&2; exit 1');
    expect(await buildBareTemplate(broken.paths)).toMatchObject({ ran: true, ok: false, said: ['Error: Unable to resolve module nowhere'] });
    const slow = await withExpo(() => 'exec sleep 20');
    expect(await buildBareTemplate(slow.paths, 300)).toMatchObject({ ran: false, ok: false });
    await rm(join(slow.paths.libraries, '.bin'), { recursive: true });
    expect(await buildBareTemplate(slow.paths)).toMatchObject({ ran: false, ok: false });
  });

  it('blocks on a failure and on no run; a good build is reused only while the template stays as it was', async () => {
    const { paths } = await withExpo(() => 'exit 0');
    let builds = 0;
    let result: TemplateBuild = { ran: true, ok: false, said: ['boom'] };
    const check = (ttlS = 3600) => checkTemplate(async () => { builds += 1; return result; }, paths, { libraries: true, ttlS });
    expect((await check())[0]).toMatchObject({ id: 'M6', level: 'block', verdict: 'fail', places: ['boom'] });
    result = { ran: false, ok: false, said: ['too slow'] };
    expect((await check())[0]).toMatchObject({ level: 'block', verdict: 'did-not-run' });
    result = { ran: true, ok: true, said: [] };
    const good = await check();
    expect(good.map((i) => i.verdict)).toEqual(['pass', 'did-not-run']); // the app server is not started here
    await check();
    expect(builds).toBe(3);
    await check(0); // older than ready_ttl
    await writeFile(join(paths.template, 'global.css'), 'body { margin: 0 }\n');
    await check();
    expect(builds).toBe(5);
    expect((await checkTemplate(async () => result, paths, { libraries: false, ttlS: 0 }))[0]).toMatchObject({ verdict: 'did-not-run', level: 'block' });
  });
});
