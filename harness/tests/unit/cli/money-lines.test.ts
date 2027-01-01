/** What a live build says before it spends: what is left over all builds, and the line to change (O3). */
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { moneyLines } from '../../../src/cli/money-lines.ts';
import { testConfig } from '../models/helpers.ts';

async function config(live: boolean, spent: number) {
  const file = join(await mkdtemp(join(tmpdir(), 'mobigen-money-')), 'spend.jsonl');
  await writeFile(file, `${JSON.stringify({ ts: '', build: 'b', vendor: 'anthropic', model: 'm', cost_micro_usd: spent })}\n`);
  return { ...testConfig((c) => { c.live = live; c.settings.budget.vendor_total = { anthropic: 5_000_000 }; }), spend_file: file };
}

describe('the money said before a build', () => {
  it('says what is left, and names the line when the build will likely cost more', async () => {
    const lines = await moneyLines(await config(true, 3_500_000), 4_700_000);
    expect(lines[0]).toMatch(/^Money left for anthropic over all builds: USD 1\.50 of USD 5\.00/);
    expect(lines[1]).toMatch(/To raise it: budget\.vendor_total\.anthropic in config\/settings\.yaml, line \d+/);
    expect(await moneyLines(await config(true, 0), 1_000_000)).toHaveLength(1);
  });
  it('says nothing in practice mode', async () => {
    expect(await moneyLines(await config(false, 0), 1_000_000)).toEqual([]);
  });
});
