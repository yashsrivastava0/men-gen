/**
 * A build driven to its end by commands alone: the real conductor over pretend parts, and a new conductor for every
 * command, as when each one is its own process.
 */
import { mkdir, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import { drive, live, newDisk, settings, type Life } from '../conductor/pretend.ts';

it('approve, answer and backend take a build from the examples to finished', async () => {
  const buildsDir = await mkdtemp(join(tmpdir(), 'bycli-'));
  await mkdir(join(buildsDir, 'app'));
  const disk = newDisk();
  let l: Life = live(disk);
  const lines: string[] = [];
  const config = { live: false, settings: settings() };
  const ctx: CliContext = {
    out: (line) => lines.push(line), err: (line) => lines.push(line), env: {}, buildsDir, loadConfig: async () => config as never, ask: async () => null, openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async () => {
      l = live(disk);
      return {
        config, paths: { root: join(buildsDir, 'app') }, conductor: l.conductor, close: async () => {},
        state: { hasBuild: () => true, subscribe: () => () => {}, flush: async () => {} },
      } as unknown as Harness;
    },
  };
  /** one command; the clock of the conductor it composed runs while it works */
  const command = async (...argv: string[]): Promise<number> => {
    let code = -1;
    const done = run(argv, ctx).then((c) => (code = c));
    for (let i = 0; i < 6000 && code === -1; i += 1) {
      await new Promise((r) => setTimeout(r, i % 20 === 0 ? 5 : 0));
      await l.clock.advance(1000);
    }
    await done;
    return code;
  };
  await drive(l, l.conductor.start());

  expect(await command('approve', 'app', 'preview1')).toBe(6); // only the examples are asked
  expect(await command('approve', 'app')).toBe(3);
  expect([disk.build.phase, disk.build.approvals.preview1]).toEqual(['preview1', null]);
  expect(await command('answer', 'app', 'I want changes')).toBe(3);
  expect(disk.build.phase).toBe('6');
  expect(await command('backend', 'app')).toBe(3);
  expect([disk.build.phase, disk.build.store]).toEqual(['preview2', 'pg']);
  expect(await command('backend', 'app')).toBe(6);
  expect(await command('approve', 'app')).toBe(0);
  expect(disk.build.status).toBe('finished');
  expect(lines.join('\n')).toContain('The backend comes after the first preview.');
}, 120_000);

it('a command on a stopped build says how to go on, not that the builder is not running', async () => {
  const buildsDir = await mkdtemp(join(tmpdir(), 'bycli-'));
  await mkdir(join(buildsDir, 'app'));
  const lines: string[] = [];
  const config = { live: false, settings: settings() };
  const snapshot = { build: { app: 'app', status: 'stopped', phase: 'preview1' }, phases: [], questions: [], changes: [], tasks: [] };
  const conductor = { snapshot: () => snapshot, start: async () => {}, act: async () => ({ ok: false, say: 'The builder is not running yet.' }) };
  const ctx: CliContext = {
    out: (line) => lines.push(line), err: (line) => lines.push(line), env: {}, buildsDir, loadConfig: async () => config as never, ask: async () => null, openUrl: async () => {}, onInterrupt: () => () => {}, exitNow: () => {},
    compose: async () => ({
      config, paths: { root: join(buildsDir, 'app') }, conductor, close: async () => {},
      state: { hasBuild: () => true, subscribe: () => () => {}, flush: async () => {} },
    }) as unknown as Harness,
  };

  expect(await run(['wish', 'app', 'bigger buttons'], ctx)).toBe(6);
  expect(lines.join('\n')).toContain('This build is stopped. Go on with it first: resume app');
  expect(lines.join('\n')).not.toContain('not running');
});
