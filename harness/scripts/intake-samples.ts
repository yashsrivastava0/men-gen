/**
 * Runs phase 0 on both sample books and prints the reports: node scripts/intake-samples.ts [folder for the models]
 * The samples are stand-ins whose stored hash does not match, so the hash is allowed to differ.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import type { HarnessConfig, Settings } from '../src/contracts/index.ts';
import { buildPaths, canonicalJson, writeAtomic } from '../src/core/index.ts';
import { reportText, runIntake } from '../src/intake/index.ts';

const SAMPLES = resolve(import.meta.dirname, '../../docs/spec-agent/outputs/stand-in-2026-12-25');
const BOOKS = { 'box-by-box': 'run_01MAPJBN8DD3ME1P9J6J4DM8ZH', 'morning-bread': 'run_01MAPJ73DC7FVQ8MSTWVDV9C6Y' };

const target = process.argv[2];
const settings = parse(await readFile(join(import.meta.dirname, '../config/settings.yaml'), 'utf8')) as Settings;
const config: HarnessConfig = { settings, models: {}, live: false, keys: { anthropic: false, openai: false, google: false, pexels: false } };
const builds = await mkdtemp(join(tmpdir(), 'intake-samples-'));
try {
  for (const [name, run] of Object.entries(BOOKS)) {
    const { report, model, bookHash } = await runIntake({
      bookDir: join(SAMPLES, run, 'book'), paths: buildPaths(builds, name), config,
      answers: { country: null, currency: null }, allowUnverifiedHash: true,
    });
    console.log(`\n==== ${name}: ${report.result}, book ${bookHash.slice(0, 12)}, model ${model ? 'made' : 'not made'}`);
    console.log(reportText(report));
    if (model && target) await writeAtomic(join(target, `${name}.json`), canonicalJson(model));
  }
} finally {
  await rm(builds, { recursive: true, force: true });
}
