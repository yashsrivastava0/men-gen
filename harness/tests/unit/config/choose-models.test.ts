/** One vendor's key is enough: which model each job gets for each set of keys (design 6.11). Fake keys, no .env. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/index.ts';
import type { HarnessConfig } from '../../../src/contracts/index.ts';
import { JOBS } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';

const none = '/nonexistent/.env';
const A = { ANTHROPIC_API_KEY: 'fake-key-a-123' };
const O = { OPENAI_API_KEY: 'fake-key-o-123' };
const load = (env: Record<string, string>): HarnessConfig => loadConfig({ envFile: none, env });
const table = (c: HarnessConfig): Record<string, string[]> =>
  Object.fromEntries(JOBS.map((job) => [job, [c.settings.jobs[job].model, c.settings.jobs[job].backup]]));
const vendors = (c: HarnessConfig): Set<string> => new Set(Object.values(table(c)).flat().map((id) => c.models[id]!.vendor));

let dir: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'mobigen-choose-')); });
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('the choice by keys', () => {
  it('Anthropic alone, default settings: only Sonnet and Haiku, no Opus anywhere, not even as a backup (O2, C6)', () => {
    const c = load(A);
    expect(vendors(c)).toEqual(new Set(['anthropic']));
    expect(new Set(Object.values(table(c)).flat())).toEqual(new Set(['claude-sonnet-5-6', 'claude-haiku-5-5']));
    expect(table(c)).toMatchObject({
      kit: ['claude-sonnet-5-6', 'claude-sonnet-5-6'], screen: ['claude-haiku-5-5', 'claude-sonnet-5-6'], // same: no backup
      fixer: ['claude-haiku-5-5', 'claude-sonnet-5-6'], reviewer: ['claude-sonnet-5-6', 'claude-sonnet-5-6'],
    });
  });
  it('the Anthropic-only settings file holds no Opus either', () => {
    const c = loadConfig({ overlayFile: join(HARNESS_ROOT, 'config/vendors/anthropic.yaml'), envFile: none, env: A });
    expect(new Set(Object.values(table(c)).flat())).toEqual(new Set(['claude-sonnet-5-6', 'claude-haiku-5-5']));
  });
  it('OpenAI alone: every job and backup is OpenAI, and no backup is the job’s own model', () => {
    const c = load(O);
    expect(vendors(c)).toEqual(new Set(['openai']));
    for (const [model, backup] of Object.values(table(c))) expect(backup).not.toBe(model);
    expect(table(c)).toMatchObject({
      kit: ['gpt-6.1-sol', 'gpt-6.1-terra'], screen: ['gpt-6-luna', 'gpt-6.1-terra'],
      fixer: ['gpt-6-luna', 'gpt-6.1-terra'], reviewer: ['gpt-6.1-sol', 'gpt-6.1-terra'],
    });
  });
  it('both keys: as before the lists, with review and backup on the other vendor', () => {
    const c = load({ ...A, ...O });
    expect(table(c)).toMatchObject({
      kit: ['claude-sonnet-5-6', 'gpt-6.1-sol'], screen: ['claude-haiku-5-5', 'gpt-6-luna'], calls: ['claude-haiku-5-5', 'gpt-6-luna'],
      data: ['claude-haiku-5-5', 'gpt-6-luna'], fixer: ['claude-haiku-5-5', 'gpt-6-luna'],
      reviewer: ['gpt-6.1-sol', 'claude-sonnet-5-6'], 'test-compare': ['gpt-6.1-sol', 'claude-sonnet-5-6'],
    });
    expect(c.settings.tiers).toEqual({ strong: 'claude-sonnet-5-6', middle: 'claude-sonnet-5-6', cheap: 'claude-haiku-5-5', other: 'gpt-6.1-sol' });
  });
  it('no key, or only a key with no model set up: the first choices stand, so practice mode works', () => {
    const both = table(load({ ...A, ...O }));
    expect(table(load({}))).toEqual(both);
    expect(table(load({ GROQ_API_KEY: 'fake-key-q-123' }))).toEqual(both);
  });
  it('a Gemini key alone builds too: the lists end with its models', () => {
    const c = load({ GEMINI_API_KEY: 'fake-key-g-123' });
    expect(vendors(c)).toEqual(new Set(['google']));
    expect(table(c)).toMatchObject({ kit: ['gemini-helium', 'gemini-3.8-flash'], screen: ['gemini-3.5-flash-lite', 'gemini-helium'] });
  });
  it('takes a key from .env, and one in the process environment counts beside it', async () => {
    const envFile = join(dir, '.env');
    await writeFile(envFile, 'OPENAI_API_KEY="fake-key-in-file-1"\nANTHROPIC_API_KEY=\nPEXELS_API_KEY=fake-pexels-in-file\n');
    const fromFile = loadConfig({ envFile, env: { ANTHROPIC_API_KEY: '' } });
    expect(fromFile.keys).toMatchObject({ anthropic: false, openai: true, pexels: true });
    expect(vendors(fromFile)).toEqual(new Set(['openai']));
    expect(loadConfig({ envFile, env: A }).settings.jobs.screen).toMatchObject({ model: 'claude-haiku-5-5', backup: 'gpt-6-luna' });
  });
});

describe('what the files may not hold', () => {
  async function changed(file: 'settings.yaml' | 'models.yaml', from: string, to: string) {
    const text = await readFile(join(HARNESS_ROOT, 'config', file), 'utf8');
    expect(text).toContain(from);
    await writeFile(join(dir, file), text.replace(from, to));
    const key = file === 'settings.yaml' ? 'settingsFile' : 'modelsFile';
    return () => loadConfig({ [key]: join(dir, file), envFile: none, env: A });
  }
  it('a price that is missing or zero is refused, never counted as free', async () => {
    const luna = 'price: {input: 100000, output: 500000, read: 10000, write_short: 125000, write_long: 250000}';
    expect(await changed('models.yaml', luna, 'price: {output: 500000, read: 10000, write_short: 125000, write_long: 250000}')).toThrow(/gpt-6-luna\.price\.input/);
    expect(await changed('models.yaml', luna, luna.replace('output: 500000', 'output: 0'))).toThrow(/gpt-6-luna\.price\.output/);
    expect(await changed('models.yaml', `  ${luna}`, '  price: null')).toThrow(/gpt-6-luna\.price/);
  });
  it('a wrong choice further down a list is refused even where these keys would not pick it', async () => {
    expect(await changed('settings.yaml', 'gpt-6-luna,', 'gpt-6-lunar,')).toThrow(/jobs\.data\.model: "gpt-6-lunar" has no record.*"gpt-6-luna"/);
  });
  it('a tier may still be one model, without a list', async () => {
    const c = (await changed('settings.yaml', 'cheap:  [claude-haiku-5-5,  gpt-6-luna, gemini-3.5-flash-lite]', 'cheap:  claude-haiku-5-5'))();
    expect(c.settings.jobs.data.model).toBe('claude-haiku-5-5');
  });
});
