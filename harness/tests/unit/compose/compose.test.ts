import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Compose } from '../../../src/cli/context.ts';
import { composeHarness, type Harness } from '../../../src/compose/index.ts';
import type { Book } from '../../../src/intake/index.ts';
import type { BuildRecord, RoleDefinition, TaskRecord } from '../../../src/contracts/index.ts';

const PRACTICE = { LLM_MODE: 'practice' }; // said aloud, so a harness/.env can never make a test live
let dir = '';
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'compose-')); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

// the commands describe the harness they expect in a type of their own; this line fails to compile when the two drift apart
const forTheCommands: Compose = composeHarness;

describe('composeHarness', () => {
  it('puts every part together in practice mode, without a key, and closes twice without harm', async () => {
    const harness = await forTheCommands({ buildsDir: dir, app: 'demo', env: PRACTICE }) as Harness;
    expect(harness.config.live).toBe(false);
    expect(harness.paths.root).toBe(join(dir, 'demo'));
    expect(harness.state.hasBuild()).toBe(false);
    expect(harness.parts.runner.running()).toBe(0);
    expect(harness.parts.gate.idle()).toBe(true);
    await harness.close();
    await harness.close();
  });

  it('is live only by LLM_MODE=live (repository rule 13)', async () => {
    const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: { LLM_MODE: 'mock', ANTHROPIC_API_KEY: 'not-a-key' } });
    expect(harness.config.live).toBe(false);
    await harness.close();
  });

  it('a build begun with --model keeps that model for the commands after it, until another one is named', async () => {
    const one = async (more: { model?: string } = {}): Promise<string> => {
      const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: PRACTICE, ...more });
      await harness.keepSettings();
      await harness.close();
      return harness.config.settings.jobs.kit.model;
    };
    expect(await one({ model: 'muse-spark-1.3' })).toBe('muse-spark-1.3');
    expect(await one()).toBe('muse-spark-1.3');
    expect(await one({ model: 'gpt-6-luna' })).toBe('gpt-6-luna');
    expect(await one()).toBe('gpt-6-luna');
  });

  it('refuses a name that leaves the builds folder and writes nothing', async () => {
    await mkdir(join(dir, 'builds'));
    await expect(composeHarness({ buildsDir: join(dir, 'builds'), app: '../out', env: PRACTICE })).rejects.toThrow('folder name');
    expect(await readdir(dir)).toEqual(['builds']);
  });

  it('gives the fixer\'s web tools a model, when they are turned on', async () => {
    const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: PRACTICE });
    (harness.config.settings as unknown as { web: { enabled: boolean } }).web.enabled = true;
    const now = new Date().toISOString();
    await harness.state.saveBuild({
      id: 'bld_1', app: 'demo', name: 'Demo', phase: '5', status: 'running', paused_because: null, book_dir: dir, book_hash: 'x', app_version: 'v0', shared_revision: 0,
      answers: {}, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory', versions: { harness: '0.1.0', runtime: '0.1.0', template: '0.1.0', node: '24' }, created: now, updated: now,
    } as BuildRecord);
    const task = { id: 'tsk_1', role: 'fixer', phase: '5', copy: dir, attempt: 1, priority: 1, files: [], tries: {}, brief: {}, lease: [], depends_on: [], status: 'running' } as unknown as TaskRecord;
    await harness.state.saveTask(task);
    const search = harness.parts.toolbox.toolsFor({ name: 'fixer', tools: [] } as unknown as RoleDefinition, task).find((t) => (t.name as string) === 'web_search')!;
    const said = await search.run({ query: 'expo camera permission' }, { signal: new AbortController().signal, task });
    expect(said.text).not.toContain('No model with a web search is connected');
    await harness.close();
  });

  // the slow one: the machine checks of a real intake export the bare template once
  it('refuses a book whose app model has lost references, one plain sentence for each', { timeout: 120_000 }, async () => {
    const box = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJBN8DD3ME1P9J6J4DM8ZH/book');
    const book = JSON.parse(await readFile(join(box, 'records.json'), 'utf8')) as Book;
    const screen = book.works[0]!;
    screen.parts[0]!.modes = ['nowhere'];
    screen.inputs[0]!.writes = 'requestCode.nothing';
    screen.actions[0]!.failures[0]!.mode = 'under the button';
    const broken = join(dir, 'broken');
    await mkdir(broken);
    await writeFile(join(broken, 'records.json'), JSON.stringify(book));
    await cp(join(box, 'START.md'), join(broken, 'START.md'));

    const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: PRACTICE });
    const { report, model } = await harness.intake(broken, { allowUnverifiedHash: true });
    await harness.close();
    expect(report.result).toBe('blocked');
    expect(model).toBeNull();
    const said = report.blockers.filter((b) => b.id.startsWith('model.')).map((b) => b.say);
    expect(said).toHaveLength(3);
    expect(said.join('\n')).toContain('names the mode "SCR-001: nowhere", which does not exist');
    expect(said.join('\n')).toContain('names the call output "requestCode.nothing", which does not exist');
    expect(said.join('\n')).toContain('names the mode "SCR-001: under the button", which does not exist');
  });

  it('serves the page and takes it down when it closes', async () => {
    const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: PRACTICE });
    const page = await harness.web(0);
    expect((await fetch(`${page.url}/`)).status).toBe(200);
    await harness.close();
    await expect(fetch(`${page.url}/`)).rejects.toThrow();
  });
});
