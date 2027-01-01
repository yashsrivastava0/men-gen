/**
 * "Three apps of one category must differ" (design 7.20): code compares the new look with the looks of the apps built
 * before it, on seven things. It is checked where `quality.look_axes_min` has a number, and only for a look the art
 * director chose: the book's look and a look the user asked for are theirs. Only what can be measured is measured;
 * whether two apps read as one template is the reviewer's and the owner's call.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { AppModel } from '../contracts/index.ts';

const MOST = 4; // the newest ones, as the art director is shown (src/context/recent-looks.ts)
const FAR = 60; // of 441, the longest way between two colours
const CORNERS = 4; // points

const colour = (model: AppModel, role: string) => {
  const hex = /^#([0-9a-f]{6})/i.exec(model.look.colours[role]?.light ?? '')?.[1];
  return hex ? [0, 2, 4].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) : null;
};
const apart = (a: number[] | null, b: number[] | null) => a !== null && b !== null && Math.hypot(...a.map((part, i) => part - b[i]!)) > FAR;

const families = (model: AppModel, roles: string[]) => [...new Set(model.look.fonts.filter((f) => roles.includes(f.role)).map((f) => f.family.trim().toLowerCase()))].sort().join();
const shadows = (text: string) => /shadow/i.test(text) && !/(no|without) (drop )?shadow/i.test(text);
const motion = (model: AppModel) => model.look.motion.map((m) => `${m.name} ${Math.round(m.duration_ms / 50)} ${m.easing}`).sort().join();
const words = (text: string) => new Set(text.toLowerCase().match(/\p{L}{4,}/gu) ?? []);
function alike(a: string, b: string): number {
  const [one, two] = [words(a), words(b)];
  const both = [...one].filter((word) => two.has(word)).length;
  return one.size + two.size === 0 ? 1 : both / (one.size + two.size - both);
}

/** For each family of screen (list, form, detail ...): where its chosen layout puts the main action. */
function places(model: AppModel): Map<string, string> {
  const found = new Map<string, Set<string>>();
  for (const screen of Object.values(model.screens)) {
    const where = screen.layouts[screen.layout]?.action_place.toLowerCase().match(/\b(bottom|top|inline|floating|bar|end|row)\b/g) ?? [];
    for (const word of where) found.set(screen.family, (found.get(screen.family) ?? new Set()).add(word));
  }
  return new Map([...found].map(([family, set]) => [family, [...set].sort().join()]));
}
function otherLayouts(a: AppModel, b: AppModel): boolean {
  const [one, two] = [places(a), places(b)];
  const shared = [...one.keys()].filter((family) => two.has(family));
  return shared.length > 0 && shared.filter((family) => one.get(family) !== two.get(family)).length * 2 > shared.length;
}

const AXES: [string, (a: AppModel, b: AppModel) => boolean][] = [
  ['navigation style', (a, b) => a.look.navigation.kind !== b.look.navigation.kind],
  ['font pair', (a, b) => families(a, ['display', 'title', 'heading']) !== families(b, ['display', 'title', 'heading']) || families(a, ['body']) !== families(b, ['body'])],
  ['colour distance', (a, b) => ['ground', 'main'].some((role) => apart(colour(a, role), colour(b, role)))],
  ['corners and depth', (a, b) => Math.abs(a.look.corner - b.look.corner) >= CORNERS || shadows(a.look.depth) !== shadows(b.look.depth)],
  ['motion styles', (a, b) => motion(a) !== motion(b)],
  ['layout families', otherLayouts],
  ['picture style', (a, b) => alike(a.look.pictures, b.look.pictures) < 0.5],
];

export const differingAxes = (a: AppModel, b: AppModel): string[] => AXES.filter(([, differs]) => differs(a, b)).map(([name]) => name);

/** A saved model keeps its screens beside app.json, one file each (app-model/files.ts). */
function saved(folder: string): AppModel {
  const read = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as unknown;
  const screens = readdirSync(join(folder, 'screens')).filter((name) => name.endsWith('.json')).map((name) => read(join(folder, 'screens', name)) as AppModel['screens'][string]);
  return { ...read(join(folder, 'app.json')) as AppModel, screens: Object.fromEntries(screens.map((screen) => [screen.id, screen])) };
}

/** The builds beside this one whose look somebody chose, newest first. The same book built again need not differ. */
function earlier(root: string, book: string): { name: string; model: AppModel }[] {
  const builds = dirname(root);
  const found: { at: number; name: string; model: AppModel }[] = [];
  let names: string[] = [];
  try { names = readdirSync(builds).sort(); } catch { return []; }
  for (const name of names) {
    if (name === basename(root)) continue;
    const folder = join(builds, name, 'live', 'shared', 'model');
    try {
      const model = saved(folder);
      if (model.look.by !== 'book' && model.source.book_hash !== book) found.push({ at: statSync(join(folder, 'app.json')).mtimeMs, name, model });
    } catch { /* no build there, or one that cannot be read: nothing to differ from */ }
  }
  return found.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name)).slice(0, MOST);
}

export function tooAlike(root: string, model: AppModel, least: number | null): { id: string; at: string; why: string }[] {
  // the book's own look, and one a change of the user made, are theirs; else the art director chose it (its task's ID)
  if (least === null || model.look.by === 'book' || model.look.by.startsWith('chg_')) return [];
  return earlier(root, model.source.book_hash).flatMap((other) => {
    let differ: string[];
    try { differ = differingAxes(model, other.model); } catch { return []; } // an older model of another shape
    if (differ.length >= least) return [];
    const same = AXES.map(([name]) => name).filter((name) => !differ.includes(name));
    return [{
      id: 'look.too_alike', at: 'look',
      why: `This look differs from the earlier app "${other.name}" in ${differ.length ? differ.join(', ') : 'nothing'} only; ${least} of ${AXES.length} must differ (quality.look_axes_min). Change some of: ${same.join(', ')}.`,
    }];
  });
}
