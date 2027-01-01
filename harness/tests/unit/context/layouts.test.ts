/**
 * The book draws two or three layouts for a screen and one is built (START-HERE M2): the choice carries its reason, the
 * art director sees the others and may switch with a reason of its own, and the screen worker reads why.
 */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyOps } from '../../../src/app-model/ops/index.ts';
import { createContext } from '../../../src/context/index.ts';
import type { AppModel, HarnessConfig, RoleName, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths } from '../../../src/core/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';

const model = await sampleModel('box-by-box');
const several = Object.values(model.screens).find((s) => Object.keys(s.layouts).length > 1)!;
const [first, second] = Object.keys(several.layouts) as [string, string];

const pick = (actor: 'art-director' | 'editor', more: Record<string, unknown>) =>
  applyOps(model, [{ op: 'layout.set', screen: several.id, why: 'the paper list is this app', ...more }], { actor, by: 'tsk_art', add_only: false, user_change: false });

async function built(role: RoleName, app: AppModel, more: Partial<TaskRecord> = {}) {
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'layouts-')), 'app');
  const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
  const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
  const task = { id: 'tsk_1', role, phase: '2a', title: 'Work', screen: null, screens: [], group: null, area: null, lease: [], tries: {}, brief: {}, change: null, ...more } as unknown as TaskRecord;
  return context.build(task, { appDir: paths.live, model: app, notes: [] });
}

describe('the layout of a screen', () => {
  it('is the one the book recommends, and says so with the book’s reason', () => {
    expect(several.layout).toBe(first);
    expect(several.layouts[first]!.recommended).toBe(true);
    expect(several.layout_why).toMatch(/^the book recommends it; good when: \S/);
    expect(several.layouts[second]!.good_when).toBeTruthy();
    const single = Object.values(model.screens).find((s) => Object.keys(s.layouts).length === 1);
    expect(single?.layout_why).toBeUndefined();
  });

  it('can be changed by the art director, with its reason, but not redrawn by it', () => {
    const chosen = pick('art-director', { choose: second });
    expect(chosen).toMatchObject({ ok: true });
    if (!chosen.ok) return;
    expect(chosen.model.screens[several.id]).toMatchObject({ layout: second, layout_why: 'the paper list is this app' });
    expect(pick('art-director', { set: { bar: 'no bar' } })).toMatchObject({ ok: false, code: 'not_allowed' });
    expect(pick('editor', { set: { bar: 'no bar' } })).toMatchObject({ ok: true });
  });

  it('is offered to the art director and to no other worker of the shared parts', async () => {
    const art = (await built('art-director', model)).group;
    expect(art).toContain('LAYOUTS THE BOOK OFFERS');
    expect(art).toContain(`- ${several.id}: A* "${several.layouts[first]!.name}"`);
    expect(art).toContain(`| B "${several.layouts[second]!.name}"`);
    expect((await built('kit', model)).group).not.toContain('LAYOUTS THE BOOK OFFERS');
  });

  it('stands in the screen’s sheet with the reason', async () => {
    const chosen = pick('editor', { choose: second });
    if (!chosen.ok) throw new Error(chosen.why);
    const context = createContext({ paths: buildPaths(await mkdtemp(join(tmpdir(), 'layouts-')), 'app'), config: {} as HarnessConfig, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    expect(context.sheet(chosen.model, several.id, 'screen')).toContain('chosen because: the paper list is this app');
    expect(context.sheet(chosen.model, several.id, 'screen')).toContain(`${second} "${several.layouts[second]!.name}"`);
    expect(context.sheet(model, several.id, 'screen')).toContain('chosen because: the book recommends it');
  });
});
