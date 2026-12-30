/** `cache.anchor_picture`: one approved example picture in the screen workers' group message from the start (design 6.14). */
import { mkdir, mkdtemp, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { HarnessConfig, RoleName, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, newId } from '../../../src/core/index.ts';
import { createContext } from '../../../src/context/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';

const task = (role: RoleName, screen: string, group: string): TaskRecord => ({
  id: newId('tsk'), build: newId('bld'), kind: role === 'screen' ? 'screen' : 'example', role, phase: '4', title: 'A screen', screen, screens: [screen], group, area: null,
  status: 'running', step: '', attempt: 1, priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null,
  seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 },
  degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: '', updated: '',
});
const png = (red: number): Promise<Buffer> => sharp({ create: { width: 40, height: 80, channels: 3, background: { r: red, g: 0, b: 0 } } }).png().toBuffer();

describe('the anchor picture', () => {
  it('is one approved example picture, the same bytes for every screen worker, and only when the setting is on', async () => {
    const model = await sampleModel('box-by-box');
    const example = model.examples[0] ?? Object.keys(model.screens)[0]!;
    const withExamples = { ...model, examples: [example] };
    const screen = Object.keys(model.screens).find((s) => s !== example)!;
    const group = model.screens[screen]!.group;
    const paths = buildPaths(await mkdtemp(join(tmpdir(), 'anchor-')), 'app');
    const shots = join(paths.shots, example);
    await mkdir(shots, { recursive: true });
    const shot = async (name: string, red: number, at: number): Promise<void> => {
      await writeFile(join(shots, name), await png(red));
      await utimes(join(shots, name), at, at);
    };
    await shot('tsk_a-typical-web-small.png', 200, 1000);
    await shot('tsk_a-typical-web-small-dark.png', 10, 3000);
    await shot('tsk_a-empty-web-small.png', 90, 4000);

    const make = (on: boolean) => createContext({ paths, config: { settings: { pictures: { max: 12, max_side_px: 1568 }, cache: { anchor_picture: on } } } as HarnessConfig, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    const o = { appDir: paths.live, model: withExamples, notes: [] };
    expect((await make(false).build(task('screen', screen, group), o)).pictures).toEqual([]);

    const context = make(true);
    const first = await context.build(task('screen', screen, group), o);
    expect(first.pictures).toHaveLength(1);
    expect(first.group).toContain('approved');
    const red = (await sharp(Buffer.from(first.pictures[0]!.base64, 'base64')).raw().toBuffer())[0]!;
    expect(red).toBeGreaterThan(180); // the typical state, light: not the dark or the empty one

    await shot('tsk_b-typical-web-small.png', 40, 5000); // a later look must not change the bytes in front of the cache
    const second = await context.build(task('screen', screen, group), o);
    expect([second.pictures, second.group]).toEqual([first.pictures, first.group]);
    expect((await context.build(task('example', example, model.screens[example]!.group), o)).pictures).toEqual([]);
  });
});
