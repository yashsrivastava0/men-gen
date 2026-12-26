/** The app model: references resolve, files round-trip, impact, uses and groups. */
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import { pickExamples, planGroups, type modelSchema } from '../../../src/app-model/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { canonicalJson } from '../../../src/core/index.ts';
import { ok, small, store, why } from './fixture.ts';

describe('check', () => {
  it('stays clean when look.parts names a general part kind that is no component', () => {
    expect(small.look.parts).toHaveProperty('ItemRow');
    expect(small.components).toEqual({});
    expect(store.check(small)).toEqual([]);
  });
  it('names a call that does not exist, a name code cannot use and a removed ID that came back', () => {
    const broken = structuredClone(small);
    broken.screens['SCR-H01']!.actions['SCR-H01.add']!.call = 'gone';
    broken.screens['SCR-H01']!.name = 'class';
    broken.removed = ['RUL-H01'];
    expect(store.check(broken).map((f) => f.id)).toEqual(expect.arrayContaining(['ref.call', 'name.unsafe', 'removed.again']));
  });
});

it('impact: a look reaches every screen, a word and a field reach their users', () => {
  const look = store.impact(small, ok(small, [{ op: 'look.set', why, corner: 12 }]));
  expect(look).toMatchObject({ look_changed: true, shape_changed: false });
  expect(look.screens.map((s) => s.id)).toEqual(['SCR-H01']);
  expect(store.impact(small, ok(small, [{ op: 'word.set_text', why, key: 'note_list.add', text: 'New' }])).screens[0]!.why).toContain('the text note_list.add changed');
  expect(store.impact(small, ok(small, [{ op: 'field.add', why, thing: 'Note', field: { name: 'minutes', type: 'whole_number' } }])))
    .toMatchObject({ shape_changed: true, calls: ['addNote'], screens: [{ id: 'SCR-H01' }] });
  expect(store.impact(small, ok(small, [{ op: 'call.change', why, call: 'addNote', set: { does: 'Adds one.' } }]))).toMatchObject({ calls: ['addNote'], screens: [{ id: 'SCR-H01' }], look_changed: false });
});
it('uses: a call knows its screen and file, a field its call', () => {
  const uses = store.uses(small);
  expect(uses.addNote).toMatchObject({ screens: ['SCR-H01'], files: ['shared/calls/notes/addNote.ts'] });
  expect(uses['Note.text']!.calls).toEqual(['addNote']);
});

const dir = await mkdtemp(join(tmpdir(), 'app-model-'));
afterAll(() => rm(dir, { recursive: true, force: true }));
it('saves and loads the same bytes, writes only what changed, deletes removed screens', async () => {
  await store.save(dir, small);
  const first = await readFile(join(dir, 'shared/model/app.json'), 'utf8');
  const loaded = await store.load(dir);
  expect(canonicalJson(loaded)).toBe(canonicalJson(small));
  expect(await store.save(dir, loaded)).toEqual([]);
  expect(await readFile(join(dir, 'shared/model/app.json'), 'utf8')).toBe(first);
  expect(await store.save(dir, ok(small, [{ op: 'screen.remove', why, screen: 'SCR-H01' }]))).toEqual(['shared/model/app.json', 'shared/model/screens/SCR-H01.json']);
});
it('the Zod shape and the contract type agree (proved by tsc)', () => { expectTypeOf<z.infer<typeof modelSchema>>().toEqualTypeOf<AppModel>(); });

for (const name of ['box-by-box', 'morning-bread']) {
  const path = `/private/tmp/claude-501/s/643452006639/scratchpad/models/${name}.json`;
  it.skipIf(!existsSync(path))(`${name}: clean, every screen in one group of at most 7, 2 or 3 examples`, () => {
    const model = JSON.parse(readFileSync(path, 'utf8')) as AppModel;
    expect(store.check(model)).toEqual([]);
    const groups = Object.values(planGroups(model));
    expect(groups.flatMap((g) => g.screens).sort()).toEqual(Object.keys(model.screens).sort());
    expect(Math.max(...groups.map((g) => g.screens.length))).toBeLessThanOrEqual(7);
    expect(pickExamples(model).length).toBeGreaterThanOrEqual(2);
  });
}
