/** The art director is told the looks of the apps built before this one, as its page expects (design 5.2, 6.3). */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { saveModel } from '../../../src/app-model/files.ts';
import type { AppModel, HarnessConfig, RoleName, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, newId } from '../../../src/core/index.ts';
import { createContext } from '../../../src/context/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';

const task = (role: RoleName): TaskRecord => ({
  id: newId('tsk'), build: newId('bld'), kind: 'art-direction', role, phase: '2a', title: 'Choosing the look', screen: null, screens: [], group: null, area: null,
  status: 'running', step: '', attempt: 1, priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null,
  seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 },
  degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: '', updated: '',
});
/** the model of an app whose letters and corner say which one it is; each app has its own book */
const wearing = (model: AppModel, family: string, corner: number, by: string, book = family): AppModel =>
  ({ ...model, source: { ...model.source, book_hash: book }, look: { ...model.look, by, corner, fonts: [{ ...model.look.fonts[0]!, family }] } });

describe('looks of recent apps', () => {
  it('stand in the art director’s task, without its own app and without books nobody gave a look', async () => {
    const model = await sampleModel('box-by-box');
    const builds = await mkdtemp(join(tmpdir(), 'builds-'));
    const paths = buildPaths(builds, 'mine');
    await saveModel(paths.live, wearing(model, 'Own-Letters', 3, 'art-director'));
    await saveModel(buildPaths(builds, 'bakery').live, wearing(model, 'Literata-Test', 28, 'art-director'));
    await saveModel(buildPaths(builds, 'gym').live, wearing(model, 'Changed-Letters', 2, 'chg_1'));
    await saveModel(buildPaths(builds, 'untouched').live, wearing(model, 'Book-Letters', 9, 'book'));
    await saveModel(buildPaths(builds, 'mine-before').live, wearing(model, 'Same-Book-Letters', 4, 'art-director', model.source.book_hash));
    const config = { settings: { pictures: { max: 12, max_side_px: 1568 }, quality: { look_axes_min: 3 } } } as HarnessConfig;
    const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    const o = { appDir: paths.live, model, notes: [] };

    const c = await context.build(task('art-director'), o);
    expect(c.task).toContain('Looks of recent apps');
    for (const words of ['Literata-Test', 'corner 28', 'Changed-Letters', `navigation ${model.look.navigation.kind}`]) expect(c.task).toContain(words);
    expect(c.task).not.toContain('Own-Letters');
    expect(c.task).not.toContain('Book-Letters');
    expect(c.task).not.toContain('Same-Book-Letters'); // the same book built again need not differ
    expect(c.task).toContain('differ from each of them in at least 3 of'); // told before, not only refused after
    expect((await context.build(task('kit'), o)).task).not.toContain('Looks of recent apps');
    // a look the user asked for is theirs: the earlier apps are shown, nothing is refused
    const wished = (await context.build({ ...task('art-director'), brief: { wish: 'square corners' } }, o)).task;
    expect(wished).toContain('Literata-Test');
    expect(wished).not.toContain('is refused');
  });

  it('are not there for a first app', async () => {
    const model = await sampleModel('box-by-box');
    const paths = buildPaths(await mkdtemp(join(tmpdir(), 'builds-')), 'first');
    await saveModel(paths.live, model);
    const config = { settings: { pictures: { max: 12, max_side_px: 1568 }, quality: { look_axes_min: 3 } } } as HarnessConfig;
    const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    expect((await context.build(task('art-director'), { appDir: paths.live, model, notes: [] })).task).not.toContain('recent apps');
  });
});
