/** Phase 1 on the sample books, with the real parts and no model (design 2.9, proofs 1 to 4): every route opens (START-HERE phase 3). */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BuiltApp } from '../../src/contracts/index.ts';
import { exists, HARNESS_ROOT } from '../../src/core/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { makeSkeleton, type SkeletonResult } from '../../scripts/skeleton.ts';
import { BOOKS, fingerprintOf, tempFolder } from './books.ts';
import { trialParts } from './parts.ts';

/** The second sample app (START-HERE C): another kind of app than the two above. */
const GYM = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');

describe.each([
  ['Box by Box', BOOKS.boxByBox, 20],
  ['Morning Bread', BOOKS.second, 7],
  ['the gym classes', GYM, 8],
])('the skeleton of %s', (_name, book, screens) => {
  let temp: Awaited<ReturnType<typeof tempFolder>>;
  let made: SkeletonResult;
  let parts: Awaited<ReturnType<typeof trialParts>>;
  let app: BuiltApp | null = null;

  beforeAll(async () => {
    temp = await tempFolder('skeleton');
    made = await makeSkeleton(book, join(temp.dir, 'one', 'live'));
    parts = await trialParts(made.paths);
  });
  afterAll(async () => {
    await parts?.trials.closeAll();
    await parts?.processes.killAll();
    await temp?.remove();
  });

  it('has a route file, a placeholder and a root ID for every written screen', async () => {
    expect(Object.keys(made.model.screens)).toHaveLength(screens);
    for (const id of Object.keys(made.model.screens)) {
      expect(await exists(join(made.appDir, 'frontend/screens', id, 'Screen.tsx')), id).toBe(true);
    }
  });

  it('gives the same bytes when it is made twice', async () => {
    const again = await makeSkeleton(book, join(temp.dir, 'two', 'live'));
    expect(await fingerprintOf(again.appDir)).toEqual(await fingerprintOf(made.appDir));
  });

  it('is unchanged by generating again over itself, and the manifest agrees', async () => {
    const before = await fingerprintOf(made.appDir);
    const generators = createGenerators();
    await generators.generate(made.model, made.appDir);
    expect(await generators.seed(made.model, made.appDir)).toEqual([]);
    expect(await fingerprintOf(made.appDir)).toEqual(before);
    expect(await generators.verify(made.model, made.appDir)).toEqual({ same: true, different: [] });
  });

  it('type-checks with the settings of the template', async () => {
    const run = await parts.processes.run([join('node_modules', '.bin', 'tsc'), '--noEmit', '-p', '.'], { cwd: made.appDir, timeoutMs: 300_000 });
    expect(run.stdout.split('\n').filter((line) => line.includes('error TS')).slice(0, 20)).toEqual([]);
    expect(run.code).toBe(0);
  });

  it('exports for the web', async () => {
    const built = await parts.trials.buildWeb(made.appDir);
    expect(built.ok ? [] : built.problems).toEqual([]);
    if (built.ok) app = built.app;
    expect(await exists(join(app!.webDir, 'index.html'))).toBe(true);
    // the maps turn an app error's position into the app's own file and line (B11)
    expect((await readdir(join(app!.webDir, '_expo/static/js/web'))).filter((f) => f.endsWith('.js.map'))).not.toEqual([]);
  });

  it('starts its server, answers /_health, and opens every route with its root ID and a clean console', async () => {
    expect(app, 'the web export did not build, so no route was opened').not.toBeNull();
    const running = await parts.trials.serve(app!, { mode: 'test', dataDir: join(temp.dir, 'data') });
    try {
      const health = await fetch(`${running.url}/_health`);
      expect(health.status).toBe(200);
      expect(await health.json()).toMatchObject({ ok: true, store: 'memory' });
      expect(await parts.trials.startTest(running, made.model)).toEqual([]);
      expect(running.errors()).toEqual([]);
    } finally {
      await running.stop();
    }
  });
});
