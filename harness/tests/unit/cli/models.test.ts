/** `models`: says each job's model and backup and which keys are there, and never a key's value. */
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/index.ts';
import type { CliContext } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';

async function lines(env: Record<string, string>, ...args: string[]): Promise<string[]> {
  const out: string[] = [];
  // no .env is read: the keys are the ones given here
  const ctx = { out: (l: string) => out.push(l), err: (l: string) => out.push(l), env: {}, loadConfig: async (_env: unknown, _file: unknown, model?: string) => loadConfig({ envFile: '/nonexistent/.env', env, ...(model ? { model } : {}) }) } as unknown as CliContext;
  expect(await run(['models', ...args], ctx)).toBe(0);
  return out;
}
const row = (text: string[], start: string): string[] => text.find((l) => l.startsWith(`${start} `))!.split(/\s+/);

describe('models', () => {
  it('with one key: the model, level and backup of each job, the price source, presence only', async () => {
    const key = 'fake-key-that-must-not-show';
    const text = await lines({ OPENAI_API_KEY: key });
    expect(row(text, 'screen')).toEqual(['screen', 'gpt-6-luna', 'high', 'gpt-6.1-terra']);
    expect(row(text, 'gpt-6.1-terra')).toEqual(['gpt-6.1-terra', 'openai', '1.00', '5.00', '0.05', 'yes', 'same']);
    const all = text.join('\n');
    expect(all).toContain('anthropic no (ANTHROPIC_API_KEY); openai yes (OPENAI_API_KEY)');
    expect(all).toContain('from config/models.yaml. The money limit (USD 60.00 a build)');
    expect(all).not.toContain(key);
    expect(all).not.toContain('No key for any model');
  });
  it('with Meta alone: Ember with Spark behind it, Spark with Ember, and Meta\'s prices', async () => {
    const text = await lines({ META_API_KEY: 'fake-key-m-123' });
    expect(row(text, 'screen')).toEqual(['screen', 'muse-ember-1.1', 'high', 'muse-spark-1.3']);
    expect(row(text, 'kit')).toEqual(['kit', 'muse-spark-1.3', 'high', 'muse-ember-1.1']);
    expect(row(text, 'muse-ember-1.1')).toEqual(['muse-ember-1.1', 'meta', '0.07', '0.35', '0.002', 'yes', 'same']);
    expect(row(text, 'muse-spark-1.3')).toEqual(['muse-spark-1.3', 'meta', '1.25', '4.25', '0.15', 'yes', 'same']);
    expect(text.join('\n')).not.toContain('No key for any model');
  });
  it('with none: says so, and what to do', async () => {
    const text = (await lines({})).join('\n');
    expect(text).toContain('No key for any model below');
    expect(text).toContain('Put one key in the .env at the top of the repository: META_API_KEY or ANTHROPIC_API_KEY or OPENAI_API_KEY or GEMINI_API_KEY. One vendor is enough.');
  });
  it('with --model: that one for every job, and whose key is missing although another one is there', async () => {
    const text = await lines({ OPENAI_API_KEY: 'sk-fake' }, '--model', 'muse-spark-1.3');
    expect(row(text, 'screen')).toEqual(['screen', 'muse-spark-1.3', 'high', 'none']);
    expect(text).toContain('No key for any model below. Put the key in the .env at the top of the repository: META_API_KEY.');
    expect(text.join('\n')).toContain('One model for every job: muse-spark-1.3');
  });
});
