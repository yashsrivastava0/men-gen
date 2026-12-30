/** What a change of the model touches, found by code from the references, never from a worker's own list (design 8.5). */
import type { AppModel, ImpactReport } from '../contracts/index.ts';
import { canonicalJson } from '../core/index.ts';
import { referencesOf } from './references.ts';

const same = (a: unknown, b: unknown): boolean => canonicalJson(a ?? null) === canonicalJson(b ?? null);
function differing(a: object, b: object): string[] {
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => !same(x[k], y[k])).sort();
}
const INNER = ['parts', 'inputs', 'actions', 'moments', 'modes', 'tests', 'layouts'] as const;

/** record -> what happened to it, in plain words; and the calls that changed or carry changed data */
function changes(before: AppModel, after: AppModel): { changed: Map<string, string>; calls: Set<string> } {
  const changed = new Map<string, string>();
  const what = (old: unknown, now: unknown) => (!old ? 'is new' : now ? 'changed' : 'is gone');
  const touched = new Set<string>();
  for (const t of differing(before.things, after.things)) {
    const [old, now] = [before.things[t], after.things[t]];
    if (!old || !now || !same([old.states, old.moves], [now.states, now.moves])) changed.set(t, `the thing ${t} ${what(old, now)}`);
    for (const f of differing(old?.fields ?? {}, now?.fields ?? {})) {
      touched.add(t);
      changed.set(`${t}.${f}`, `the field ${t}.${f} ${what(old?.fields[f], now?.fields[f])}`);
    }
  }
  const calls = new Set(differing(before.calls, after.calls));
  // a call that hands out the whole record (ref Task.id) carries every field of it
  for (const ref of referencesOf(after)) {
    if (!after.calls[ref.from] || (ref.kind !== 'field' && ref.kind !== 'thing')) continue;
    const type = ref.at.startsWith('out.') ? after.calls[ref.from]!.out[ref.at.slice(4)]?.type : undefined;
    const whole = type === 'reference' || type === 'record'; // an output of type `id` hands out the number only
    if (changed.has(ref.to) || (whole && ref.to.endsWith('.id') && touched.has(ref.to.split('.')[0]!))) calls.add(ref.from);
  }
  for (const c of calls) changed.set(c, `the call ${c} ${same(before.calls[c], after.calls[c]) ? 'carries changed data' : what(before.calls[c], after.calls[c])}`);
  for (const s of differing(before.shared, after.shared)) changed.set(s, `the shared value ${s} ${what(before.shared[s], after.shared[s])}`);
  for (const r of differing(before.rules, after.rules)) changed.set(r, `the rule ${r} ${what(before.rules[r], after.rules[r])}`);
  for (const c of differing(before.components, after.components)) changed.set(c, `the component ${c} ${what(before.components[c], after.components[c])}`);
  for (const lang of new Set([...Object.keys(before.words), ...Object.keys(after.words)])) {
    for (const w of differing(before.words[lang] ?? {}, after.words[lang] ?? {})) changed.set(w, `the text ${w} ${what(before.words[lang]?.[w], after.words[lang]?.[w])}`);
  }
  return { changed, calls };
}

/** What stored rows look like. A difference means saved data needs an upgrade step. */
export const storedShape = (m: AppModel) => Object.fromEntries(Object.entries(m.things).map(([n, t]) => [n, {
  states: t.states.map((s) => s.name), unique: t.unique,
  fields: Object.fromEntries(Object.entries(t.fields).map(([f, r]) => [f, [r.type, r.required, r.many, r.choices, r.refers_to]])),
}]));

export const shapeChanged = (before: AppModel, after: AppModel): boolean => !same(storedShape(before), storedShape(after));

export function impactOf(before: AppModel, after: AppModel): ImpactReport {
  const why = new Map<string, Set<string>>();
  const hit = (screen: string, reason: string) => { if (after.screens[screen]) why.set(screen, (why.get(screen) ?? new Set<string>()).add(reason)); };
  const added = Object.keys(after.screens).filter((s) => !before.screens[s]).sort();
  const removed = Object.keys(before.screens).filter((s) => !after.screens[s]).sort();
  const { changed, calls } = changes(before, after);
  const tests = new Set<string>(differing(before.journeys, after.journeys));
  for (const [id, scr] of Object.entries(after.screens)) {
    const old = before.screens[id];
    if (!old) hit(id, 'the screen is new');
    else for (const key of differing(old, scr)) {
      if (key === 'group' || key === 'by') continue;
      const inner = INNER.find((k) => k === key);
      hit(id, `its ${key} changed${inner ? `: ${differing(old[inner], scr[inner]).join(', ')}` : ''}`);
    }
    for (const [t, line] of Object.entries(scr.tests)) if (!same(old?.tests[t], line) || line.rules.some((r) => changed.has(r))) tests.add(t);
  }
  for (const [id, scr] of Object.entries(before.screens)) for (const t of Object.keys(scr.tests)) if (!after.screens[id]?.tests[t]) tests.add(t);
  for (const ref of [...referencesOf(before), ...referencesOf(after)]) {
    if (!ref.screen) continue;
    const reason = changed.get(ref.to) ?? (ref.kind === 'shared_field' ? changed.get(ref.to.split('.')[0]!) : undefined);
    if (reason) hit(ref.screen, reason);
    if (ref.kind === 'screen' && removed.includes(ref.to)) hit(ref.screen, `it opened ${ref.to}, which is gone`);
  }
  const look_changed = !same({ ...before.look, by: '' }, { ...after.look, by: '' });
  const everywhere = !same([before.app.languages, before.app.currency, before.app.country], [after.app.languages, after.app.currency, after.app.country]);
  for (const id of Object.keys(after.screens)) {
    if (look_changed) hit(id, 'the look changed');
    if (everywhere) hit(id, 'language, currency or country of the app changed');
  }
  const newThings = new Set(Object.keys(after.things).filter((t) => !before.things[t]));
  const ownCalls = Object.entries(after.calls).some(([n, c]) => !before.calls[n] && [...Object.values(c.in), ...Object.values(c.out)].some((f) => newThings.has(f.ref.split('.')[0]!)));
  return {
    screens: [...why].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, reasons]) => ({ id, why: [...reasons].sort() })),
    added, removed, calls: [...calls].sort(), tests: [...tests].sort(), shape_changed: shapeChanged(before, after), look_changed,
    big: added.length >= 2 || ownCalls || Object.keys(after.roles).some((r) => !before.roles[r]), // the guess of design 8.5
  };
}
