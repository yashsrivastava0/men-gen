/**
 * With the shipped settings the gate refuses an art director whose look is too like an earlier app's (design 7.20,
 * START-HERE M4). A first app passes, and so does a look the user asked for.
 */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { saveModel } from '../../../src/app-model/files.ts';
import { lookProblemsOf } from '../../../src/compose/adapters.ts';
import { loadConfig } from '../../../src/config/index.ts';
import type { AppModel, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import type { Baseline } from '../../../src/gate/baseline.ts';
import { judgeStill } from '../../../src/gate/judge/still.ts';
import type { GateDeps, Staged } from '../../../src/gate/types.ts';
import { sampleModel } from '../intake/samples.ts';

const least = loadConfig({ envFile: join(tmpdir(), 'no-such-env'), env: {} }).settings.quality.look_axes_min;

async function judged(builds: string, model: AppModel, brief: Record<string, unknown> = {}) {
  const task = { id: 'tsk_art', role: 'art-director', brief } as unknown as TaskRecord;
  const deps = { paths: buildPaths(builds, 'now'), models: { check: () => [] }, lookProblems: lookProblemsOf(buildPaths(builds, 'now'), least) } as unknown as GateDeps;
  return judgeStill(deps, null as unknown as Baseline, task, { model, tasks: [task] } as unknown as Staged);
}

describe('the look check as shipped', () => {
  it('is on, passes a first app, and refuses the next one that wears the same face', async () => {
    expect(least).toBe(3);
    const sample = await sampleModel('box-by-box');
    const builds = await mkdtemp(join(tmpdir(), 'builds-'));
    const mine: AppModel = { ...sample, source: { ...sample.source, book_hash: 'another-book' }, look: { ...sample.look, by: 'tsk_art' } };
    // the sample book's own colours must be readable, or this test would measure contrast instead
    expect(await judged(builds, mine)).toMatchObject({ verdict: 'pass' });

    await saveModel(buildPaths(builds, 'bakery').live, { ...sample, look: { ...sample.look, by: 'tsk_earlier' } });
    const refused = await judged(builds, mine);
    expect(refused.verdict).toBe('fail');
    expect(refused.problems.map((p) => p.message).join()).toContain('earlier app "bakery"');
    expect(await judged(builds, mine, { wish: 'make it like my other app' })).toMatchObject({ verdict: 'pass' });
  });
});
