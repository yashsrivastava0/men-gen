/**
 * Three app models: the book the app was built from (`before`), the book with the addition (`after`) and the app as it is
 * (`now`). Only what the addition changed is put onto the app, so what the user changed stays (design 2.13 step 5).
 */
import type { AppModel } from '../../contracts/index.ts';
import { canonicalJson } from '../../core/index.ts';

export type Tree = Record<string, unknown>;
/** Both the app and the addition changed this. `removed`: the app no longer has it at all. */
export interface Clash { path: string[]; removed: boolean }

export const same = (a: unknown, b: unknown): boolean => canonicalJson(a ?? null) === canonicalJson(b ?? null);
export const isRecord = (v: unknown): v is Tree => !!v && typeof v === 'object' && !Array.isArray(v);
const isNames = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** What code works out by itself, or keeps only as an index of who uses what. No operation writes it. */
function derived(path: string[], before: AppModel): boolean {
  const [top = '', one = '', two = ''] = path;
  if (['model_schema', 'model_version', 'shape_version', 'source', 'groups', 'examples', 'hard_screen', 'removed', 'assets'].includes(top)) return true;
  if (top === 'app') return ['slug', 'scheme', 'story_day'].includes(one);
  if (path.length === 3 && top === 'screens' && two === 'layout_why') return true; // written by `layout.set choose` from its reason
  if (path.length === 3 && ((top === 'screens' && two === 'group') || (top === 'things' && two === 'screens') || (top === 'components' && two === 'used_on')
    || (top === 'phone' && two === 'id') || (top === 'calls' && two === 'area' && one in before.calls))) return true;
  if (top === 'words' && path.at(-1) === 'placeholders') return true;
  return path.at(-1) === 'by' && top !== 'demo' && !(top === 'rules' && path.length > 3);
}

/** The model as it is compared: without the derived values, demo rows by their ID. */
export function view(model: AppModel, before: AppModel): Tree {
  const strip = (value: unknown, path: string[]): unknown => !isRecord(value) ? structuredClone(value)
    : Object.fromEntries(Object.entries(value).filter(([k]) => !derived([...path, k], before)).map(([k, v]) => [k, strip(v, [...path, k])]));
  const tree = strip(model, []) as Tree;
  const rows = model.demo.rows.map((r) => [`${r.thing} ${r.set} ${typeof r.values['id'] === 'string' ? r.values['id'] : canonicalJson(r.values)}`, structuredClone(r)]);
  (tree['demo'] as Tree)['rows'] = Object.fromEntries(rows);
  for (const screen of Object.values(tree['screens'] as Record<string, { opened_from: string[] }>)) screen.opened_from.sort();
  return tree;
}

type Layouts = { layouts: Tree; layout: string };
/**
 * A layout is an offer: only the one in use is built. A new screen brings the chosen one, as `…layout.A` (the one a new
 * screen has). Offers that came or went for a screen that is there are not carried.
 */
export function chosenLayouts(after: Tree, before: Tree): Tree {
  for (const [id, screen] of Object.entries(after['screens'] as Record<string, Layouts>)) {
    const old = (before['screens'] as Record<string, Layouts | undefined>)[id];
    if (!old) {
      const chosen = screen.layouts[screen.layout];
      screen.layout = `${id}.layout.A`;
      screen.layouts = chosen === undefined ? {} : { [screen.layout]: chosen };
      continue;
    }
    for (const name of Object.keys(screen.layouts)) if (!(name in old.layouts) && name !== screen.layout) delete screen.layouts[name];
    for (const [name, layout] of Object.entries(old.layouts)) screen.layouts[name] ??= layout;
  }
  return after;
}

type Screen = Record<'parts' | 'inputs' | 'actions', Tree> & { layouts: Record<string, { zones?: { parts: string[] }[] }> };
/**
 * The layouts of the books without what the app has removed since: a layout lists its elements in zones, and there the
 * removal is taken out of them just as `element.remove` takes it out of the app's.
 */
export function withoutRemoved(book: Tree, before: Tree, now: Tree): Tree {
  const screens = (tree: Tree) => tree['screens'] as Record<string, Screen | undefined>;
  const elements = (s: Screen) => [s.parts, s.inputs, s.actions].flatMap((group) => Object.keys(group));
  const out = structuredClone(book);
  for (const [id, screen] of Object.entries(screens(out))) {
    const [was, is] = [screens(before)[id], screens(now)[id]];
    if (!screen || !was || !is) continue;
    const have = new Set(elements(is));
    const gone = new Set(elements(was).filter((x) => !have.has(x)));
    if (gone.size) for (const layout of Object.values(screen.layouts)) for (const zone of layout.zones ?? []) zone.parts = zone.parts.filter((x) => !gone.has(x));
  }
  return out;
}

/** `keepMine`: where both changed the same value, the app's stays. What the app removed stays removed either way. */
export function merge(before: unknown, now: unknown, after: unknown, keepMine: boolean, clashes: Clash[], path: string[] = []): unknown {
  if (same(before, after)) return now;
  if (same(before, now) || same(now, after)) return after;
  if (isRecord(now) && isRecord(after) && (before === undefined || isRecord(before))) {
    const out: Tree = {};
    for (const key of new Set([...Object.keys(now), ...Object.keys(after)])) {
      const value = merge(before?.[key], now[key], after[key], keepMine, clashes, [...path, key]);
      if (value !== undefined) out[key] = value;
    }
    return out;
  }
  if ((before === undefined || isNames(before)) && isNames(now) && isNames(after)) {
    const was = before ?? [];
    return [...after.filter((x) => !(was.includes(x) && !now.includes(x))), ...now.filter((x) => !was.includes(x) && !after.includes(x))];
  }
  clashes.push({ path, removed: now === undefined });
  return keepMine || now === undefined ? now : after;
}

/** A test line that is replaced gets a new ID, so lines are compared by what they say. */
export function testLines(tree: Tree): Tree {
  const copy = structuredClone(tree);
  for (const screen of Object.values(copy['screens'] as Record<string, { tests: unknown }>)) {
    screen.tests = Object.values(screen.tests as Record<string, { given: string; when: string; then: string; rules: string[]; replaced_by?: string }>)
      .filter((t) => !t.replaced_by).map((t) => canonicalJson([t.given, t.when, t.then, t.rules])).sort();
  }
  return copy;
}

/** Every difference between `now` and `want` that `got` (the model after the operations) does not carry. */
export function notCarried(now: unknown, want: unknown, got: unknown, path: string[] = []): string[][] {
  if (same(now, want)) return [];
  if (isRecord(want) && (now === undefined || isRecord(now))) {
    if (!isRecord(got)) return [path];
    return [...new Set([...Object.keys(now ?? {}), ...Object.keys(want)])].flatMap((k) => notCarried(now?.[k], want[k], got[k], [...path, k]));
  }
  if (isNames(want) && (now === undefined || isNames(now)) && isNames(got)) {
    const was = now ?? [];
    const carried = want.every((x) => got.includes(x)) && was.every((x) => want.includes(x) || !got.includes(x))
      && same(got.filter((x) => want.includes(x)), want);
    return carried ? [] : [path];
  }
  return same(got, want) ? [] : [path];
}
