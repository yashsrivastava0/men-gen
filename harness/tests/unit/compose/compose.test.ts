import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Compose } from '../../../src/cli/context.ts';
import { composeHarness, type Harness } from '../../../src/compose/index.ts';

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

  it('refuses a name that leaves the builds folder and writes nothing', async () => {
    await mkdir(join(dir, 'builds'));
    await expect(composeHarness({ buildsDir: join(dir, 'builds'), app: '../out', env: PRACTICE })).rejects.toThrow('folder name');
    expect(await readdir(dir)).toEqual(['builds']);
  });

  it('serves the page and takes it down when it closes', async () => {
    const harness = await composeHarness({ buildsDir: dir, app: 'demo', env: PRACTICE });
    const page = await harness.web(0);
    expect((await fetch(`${page.url}/`)).status).toBe(200);
    await harness.close();
    await expect(fetch(`${page.url}/`)).rejects.toThrow();
  });
});
