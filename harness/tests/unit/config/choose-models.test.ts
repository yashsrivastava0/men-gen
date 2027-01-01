/** One vendor's key is enough: which model each job gets for each set of keys (design 6.11). Fake keys, no .env. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { keptSettings, loadConfig } from '../../../src/config/index.ts';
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
    expect(c.settings.tiers).toEqual({ strong: 'claude-sonnet-5-6', builder: 'claude-sonnet-5-6', middle: 'claude-sonnet-5-6', cheap: 'claude-haiku-5-5', other: 'gpt-6.1-sol', checker: 'gpt-6.1-sol' });
  });
  it('no key, or only a key with no model set up: the first choices stand, so practice mode works', () => {
    const first = table(load({}));
    expect(first).toMatchObject({ kit: ['muse-spark-1.3', 'muse-ember-1.1'], screen: ['muse-ember-1.1', 'muse-spark-1.3'] });
    expect(table(load({ GROQ_API_KEY: 'fake-key-q-123' }))).toEqual(first);
  });
  it('a Gemini key alone builds too: the lists end with its models', () => {
    const c = load({ GEMINI_API_KEY: 'fake-key-g-123' });
    expect(vendors(c)).toEqual(new Set(['google']));
    expect(table(c)).toMatchObject({ kit: ['gemini-helium', 'gemini-3.8-flash'], screen: ['gemini-3.5-flash-lite', 'gemini-helium'] });
  });
  it('Meta is the default: it does every job whatever other keys there are, the backups too', () => {
    const c = load({ ...A, ...O, META_API_KEY: 'fake-key-m-123' });
    expect(vendors(c)).toEqual(new Set(['meta']));
    expect(table(c)).toEqual(table(load({ META_API_KEY: 'fake-key-m-123' })));
    // the dear one sets the look, judges, and takes what the cheap one failed at; the cheap one does the rest
    const dear = JOBS.filter((job) => c.settings.jobs[job].model === 'muse-spark-1.3');
    expect([...dear].sort()).toEqual(['art-director', 'fixer-try3', 'kit', 'reviewer']);
  });
  it('a Meta key alone builds too, and its own settings file names Meta only', () => {
    const c = load({ META_API_KEY: 'fake-key-m-123' });
    expect(vendors(c)).toEqual(new Set(['meta']));
    expect(table(c)).toMatchObject({ kit: ['muse-spark-1.3', 'muse-ember-1.1'], screen: ['muse-ember-1.1', 'muse-spark-1.3'] });
    const only = loadConfig({ overlayFile: join(HARNESS_ROOT, 'config/vendors/meta.yaml'), envFile: none, env: { ...A, META_API_KEY: 'fake-key-m-123' } });
    expect(vendors(only)).toEqual(new Set(['meta']));
    expect(only.choices!.every((id) => id.startsWith('muse-'))).toBe(true);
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

describe('one model for every job', () => {
  it.each(['muse-spark-1.3', 'gpt-6.1-terra', 'claude-haiku-5-5', 'gemini-3.8-flash', 'meta-llama/llama-4-maverick'])('%s: every job gets it, nobody else is asked, whatever keys are there', (model) => {
    const c = loadConfig({ model, envFile: none, env: { ...A, ...O } });
    expect(new Set(Object.values(table(c)).flat())).toEqual(new Set([model]));
    expect(c.choices).toEqual([model]);
  });
  it('may stand in a settings file, and a build keeps what it was begun with', async () => {
    const file = join(dir, 'mine.yaml');
    await writeFile(file, 'workers: {max: 2}\nmodel: gpt-6-luna\n');
    expect(loadConfig({ overlayFile: file, envFile: none, env: O }).settings.jobs.kit.model).toBe('gpt-6-luna');
    expect(keptSettings(file, undefined)).toBe('workers: {max: 2}\nmodel: gpt-6-luna\n');
    const kept = join(dir, 'kept.yaml');
    await writeFile(kept, keptSettings(file, 'muse-spark-1.3'));
    const again = loadConfig({ overlayFile: kept, envFile: none, env: O });
    expect([again.settings.jobs.kit.model, again.settings.workers.max]).toEqual(['muse-spark-1.3', 2]);
  });
  it('a name nobody described is refused with the closest one, all there are and what to do', async () => {
    const wrong = () => loadConfig({ model: 'muse-spark-1.4', envFile: none, env: {} });
    expect(wrong).toThrow(/The model "muse-spark-1\.4" has no record in config\/models\.yaml\. Did you mean "muse-spark-1\.3"\? There are: .*claude-sonnet-5-6.*add its record/);
    const file = join(dir, 'wrong.yaml');
    await writeFile(file, 'model: nobody\n');
    expect(() => loadConfig({ overlayFile: file, envFile: none, env: {} })).toThrow(/wrong\.yaml cannot be used:\n- model: "nobody" has no record/);
  });
  it('a model that cannot do a job is refused before anything starts', async () => {
    const text = await readFile(join(HARNESS_ROOT, 'config/models.yaml'), 'utf8');
    await writeFile(join(dir, 'models.yaml'), text.replace('max_output: 32768\n  cache: {kind: automatic', 'max_output: 9000\n  cache: {kind: automatic'));
    expect(() => loadConfig({ model: 'meta-llama/llama-4-maverick', modelsFile: join(dir, 'models.yaml'), envFile: none, env: {} })).toThrow(/jobs\.kit\.model: output 32000 is more than meta-llama\/llama-4-maverick can write \(9000\)/);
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
    const c = (await changed('settings.yaml', 'cheap:   [muse-ember-1.1, muse-spark-1.3, claude-haiku-5-5, gpt-6-luna, gemini-3.5-flash-lite]', 'cheap:   claude-haiku-5-5'))();
    expect(c.settings.jobs.data.model).toBe('claude-haiku-5-5');
  });
});
