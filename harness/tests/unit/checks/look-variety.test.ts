/**
 * An app's look must differ from the looks of the apps built before it on `quality.look_axes_min` of seven things
 * (design 7.20, "Three apps of one category must differ"; START-HERE D16). Null: not decided, so not checked.
 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyOps } from '../../../src/app-model/ops/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { newId } from '../../../src/core/index.ts';
import { differingAxes, tooAlike } from '../../../src/checks/look-variety.ts';
import { lookProblemsOf } from '../../../src/compose/adapters.ts';
import { model as made, screen } from '../generators-app/model.ts';

let builds = '';
beforeEach(async () => { builds = await mkdtemp(join(tmpdir(), 'variety-')); });
afterEach(async () => { await rm(builds, { recursive: true, force: true }); });

const AXES = ['navigation style', 'font pair', 'colour distance', 'corners and depth', 'motion styles', 'layout families', 'picture style'];

function app(book: string, by: string = newId('tsk')): AppModel {
  const model = made([screen('SCR-001', 'shop', '/shop', { sign_in: 'either' })]);
  model.source.book_hash = book;
  model.look.by = by;
  placed(model, 'a bar at the bottom');
  return model;
}
/** Where every screen's chosen layout puts its main action. */
function placed(model: AppModel, where: string): void {
  for (const one of Object.values(model.screens)) {
    one.layouts = { A: { name: 'A', idea: '', recommended: true, leads: '', grouping: '', action_place: where, zones: [], bar: '', thumb: '', moves: [], moments: [], small_phone: '', large_text: '', same_in_all: [], remembered_for: '' } };
    one.layout = 'A';
  }
}
/** Another face on every one of the seven. */
function other(model: AppModel): AppModel {
  const look = model.look;
  look.navigation = { ...look.navigation, kind: look.navigation.kind === 'none' ? 'bottom-bar' : 'none' };
  look.fonts = look.fonts.map((f) => ({ ...f, family: 'Zilla Slab' }));
  look.colours = Object.fromEntries(Object.keys(look.colours).map((role) => [role, { light: '#123A2B', dark: '#F4E1C1', used_for: '' }]));
  look.corner = look.corner + 12;
  look.motion = [{ name: 'enter', what: '', why: '', how_fast: '', duration_ms: 420, easing: 'spring', without_motion: '' }];
  look.pictures = 'flat paper cut-outs on deep green, seen from above';
  placed(model, 'a floating button at the top');
  return model;
}
/** As a build keeps it: app.json without the screens, and one file for each screen (app-model/files.ts). */
async function built(name: string, model: AppModel): Promise<void> {
  const folder = join(builds, name, 'live', 'shared', 'model');
  await mkdir(join(folder, 'screens'), { recursive: true });
  const { screens, ...rest } = model;
  await writeFile(join(folder, 'app.json'), JSON.stringify(rest));
  for (const one of Object.values(screens)) await writeFile(join(folder, 'screens', `${one.id}.json`), JSON.stringify(one));
}
const paths = (name: string) => ({ root: join(builds, name) });

describe('three apps must not look like one', () => {
  it('counts the things two looks differ in', () => {
    expect(differingAxes(app('a'), app('b'))).toEqual([]);
    expect(differingAxes(other(app('a')), app('b'))).toEqual(AXES);
  });

  it('says which earlier app is too near, unless the user asked for this look', async () => {
    await built('earlier', app('one'));
    await built('same-book', app('mine'));
    const mine = app('mine');
    mine.look.corner += 12; // one thing only
    expect(tooAlike(paths('now').root, mine, 3)).toEqual([expect.objectContaining({ id: 'look.too_alike', why: expect.stringContaining('earlier') })]);
    expect(tooAlike(paths('now').root, mine, 3)[0]!.why).toContain('corners and depth');
    expect(tooAlike(paths('now').root, mine, 1)).toEqual([]);
    expect(tooAlike(paths('now').root, mine, null)).toEqual([]); // not decided
    expect(tooAlike(paths('now').root, other(app('mine')), 3)).toEqual([]);
    mine.look.by = newId('chg'); // a change the user asked for is theirs
    expect(tooAlike(paths('now').root, mine, 3)).toEqual([]);
    mine.look.by = 'art-director';
    expect(tooAlike(paths('earlier').root, mine, 3)).toEqual([]); // a build is not compared with itself, nor with the same book
  });

  it('reads the earlier app’s screens from their own files', async () => {
    await built('earlier', app('one'));
    const mine = app('mine');
    placed(mine, 'a floating button at the top'); // the only difference: where the main action stands
    expect(tooAlike(paths('now').root, mine, 1)).toEqual([]);
    expect(tooAlike(paths('now').root, mine, 2)[0]!.why).toContain('layout families');
  });

  it('reaches the gate, with the contrast problems, for a look the art director has set', async () => {
    await built('earlier', app('one'));
    const set = applyOps(app('two', 'book'), [{ op: 'look.set', why: 'a little rounder', corner: 14 }], { actor: 'art-director', by: newId('tsk'), add_only: false, user_change: false });
    if (!set.ok) throw new Error(set.why);
    const now = set.model;
    expect(lookProblemsOf(paths('now'), 3)(now).map((p) => p.id)).toContain('look.too_alike');
    expect(lookProblemsOf(paths('now'), null)(now).map((p) => p.id)).not.toContain('look.too_alike');
  });
});
