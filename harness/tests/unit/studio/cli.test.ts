import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import { notePage } from '../../../src/cli/running.ts';
import type { HarnessConfig, IntakeReport } from '../../../src/contracts/index.ts';
import { mountStudio } from '../../../src/studio/routes.ts';
import { createWeb } from '../../../src/web/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

let config: HarnessConfig;
let dir = '';
let lines: string[] = [];
let opened: string[] = [];
let asked: unknown[] = [];
let intake: { allowUnverifiedHash?: boolean; answers: unknown } | null = null;
let result: IntakeReport['result'] = 'ready';
let press = () => {};
let demo: Awaited<ReturnType<typeof demoBuild>>;
let ctx: CliContext;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'studio-cli-'));
  [lines, opened, asked, intake, result] = [[], [], [], null, 'ready'];
  config = { live: false, settings: { preview: { port: 5290 }, tests: { min_pass_share: null }, intake: {} } } as unknown as HarnessConfig;
  demo = await demoBuild(join(dir, 'builds'), { config });
  demo.conductor.start = async () => { press(); };
  await mkdir(join(dir, 'run', 'book'), { recursive: true });
  await writeFile(join(dir, 'run', 'book', 'records.json'), JSON.stringify({ meta: { name: 'Morning Bread' } }));
  const report = (): IntakeReport => ({ result, blockers: [], questions: [], warnings: [], info: [], not_built: [], guessed: [], estimate: { cost_micro_usd: 0, minutes: 1, note: '' } });
  ctx = {
    out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => config, ask: async () => null,
    openUrl: async (url) => { opened.push(url); }, onInterrupt: (fn) => { press = fn; return () => {}; }, exitNow: () => {},
    compose: async () => ({
      ...demo,
      web: async (port: number, o?: { studio?: boolean }) => { asked.push({ port, studio: o?.studio ?? false }); return { url: 'http://127.0.0.1:4999', stop: async () => {} }; },
      intake: async (request: NonNullable<typeof intake>) => { intake = request; return { report: report(), model: null, bookHash: '' }; },
      close: async () => {},
    }) as unknown as Harness,
  };
});
afterEach(() => rm(dir, { recursive: true, force: true }));

const fresh = () => { demo.state.hasBuild = () => false; demo.state.saveBuild = async () => demo.snapshot.build; };
const said = () => lines.join('\n');

describe('studio from a book folder', () => {
  it('builds like `build`, gives one address and opens it', async () => {
    fresh();
    expect(await run(['studio', join(dir, 'run'), '--country', 'de', '--currency', 'eur', '--allow-unverified-hash', '--port', '4999'], ctx)).toBe(4);
    expect(intake).toMatchObject({ answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true });
    expect(asked).toEqual([{ port: 4999, studio: true }]);
    expect(opened).toEqual(['http://127.0.0.1:4999/studio']);
    expect(said()).toContain('Studio: http://127.0.0.1:4999/studio');
    expect(said()).not.toContain('Page:');
  });
  it('a blocked book ends as `build` does', async () => {
    fresh();
    result = 'blocked';
    expect(await run(['studio', join(dir, 'run', 'book')], ctx)).toBe(2);
    expect(asked).toEqual([]);
  });
  it('stays open when the build breaks', async () => {
    fresh();
    let starts = 0;
    demo.conductor.start = async () => { starts += 1; setTimeout(() => press(), 30); throw new Error('the workspace is gone'); };
    expect(await run(['studio', join(dir, 'run')], ctx)).toBe(1);
    expect(starts).toBe(1);
    expect(said()).toContain('the workspace is gone');
    expect(said()).toContain('The build broke. Studio stays open: http://127.0.0.1:4999/studio');
  });
});

describe('studio with an app name', () => {
  it('opens it like `open`', async () => {
    expect(await run(['studio', 'demo'], ctx)).toBe(4);
    expect(asked).toEqual([{ port: 5289, studio: true }]);
    expect(opened).toEqual(['http://127.0.0.1:4999/studio']);
    expect(intake).toBeNull();
  });
  it('`open` still gives the old page, and still ends when the builder breaks', async () => {
    expect(await run(['open', 'demo'], ctx)).toBe(4);
    expect(asked).toEqual([{ port: 5289, studio: false }]);
    expect(said()).toContain('Page: http://127.0.0.1:4999');
    demo.conductor.start = async () => { throw new Error('broken'); };
    expect(await run(['open', 'demo'], ctx)).toBe(1);
  });
  it('refuses a name or folder that is not there, and options that do not fit', async () => {
    for (const argv of [['studio'], ['studio', 'nope'], ['studio', join(dir, 'nope')], ['studio', 'demo', '--country', 'DE'], ['studio', 'demo', '--no-web'], ['studio', 'demo', '--name', 'x']]) {
      expect(await run(argv, ctx), argv.join(' ')).toBe(5);
    }
    expect(said()).toContain('There is no records.json in');
  });
  it('gives the address of a harness that already runs with Studio, and says so when it runs without', async () => {
    const dist = join(dir, 'dist');
    await mkdir(dist);
    await writeFile(join(dist, 'index.html'), '__TOKEN__');
    for (const studio of [true, false]) {
      const page = await createWeb({ ...demo, port: 0, ...(studio ? { mount: (app, { token }) => mountStudio(app, { paths: demo.paths, state: demo.state, token, dist }) } : {}) });
      const forget = await notePage(demo.paths, page.url);
      lines = [];
      expect(await run(['studio', 'demo'], ctx)).toBe(studio ? 0 : 6);
      expect(said()).toContain(studio ? `Studio: ${page.url}/studio` : 'already runs without Studio');
      await forget();
      await page.stop();
    }
    expect(asked).toEqual([]);
  });
});
