/** The cost said in phase 0 follows the models chosen for each job (O3). */
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { estimate } from '../../../src/intake/report.ts';
import { testConfig } from '../models/helpers.ts';

const screens = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`SCR-00${i + 1}`, {}]));
const model = { screens, calls: { a: { area: 'x' }, b: { area: 'y' } }, examples: ['SCR-001', 'SCR-002'] } as unknown as AppModel;

describe('the estimate', () => {
  it('is a few dollars with the default models and a fraction with the cheap one everywhere', () => {
    const config = testConfig();
    const usual = estimate(model, config.settings, config.models).cost_micro_usd;
    const cheap = structuredClone(config.settings);
    for (const job of Object.values(cheap.jobs)) job.model = 'claude-haiku-5-5';
    expect(usual).toBeGreaterThan(2_000_000);
    expect(usual).toBeLessThan(10_000_000);
    expect(estimate(model, cheap, config.models).cost_micro_usd).toBeLessThan(usual / 4);
    const meta = loadConfig({ envFile: '/nonexistent/.env', env: { META_API_KEY: 'fake-key-m-123' } });
    const withMeta = estimate(model, meta.settings, meta.models).cost_micro_usd; // the shipped default: dear jobs on Spark, the rest on Ember
    expect(withMeta).toBeGreaterThan(1_000_000);
    expect(withMeta).toBeLessThan(usual);
    expect(estimate(null, config.settings, config.models)).toMatchObject({ cost_micro_usd: 0, minutes: 0 });
  });
});
