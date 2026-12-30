/** Who uses what: for each element every screen, call, rule, word, message, test and file (shared/generated/uses.json, design 2.7). */
import type { AppModel, UsesIndex } from '../contracts/index.ts';
import { elementsOf, referencesOf, targetExists } from './references.ts';

const KEYS = ['screens', 'calls', 'rules', 'words', 'messages', 'tests', 'files'] as const;
type Entry = Record<(typeof KEYS)[number], Set<string>>;

export function usesOf(model: AppModel): UsesIndex {
  const sets = new Map<string, Entry>();
  const entry = (id: string): Entry => {
    let e = sets.get(id);
    if (!e) sets.set(id, e = { screens: new Set(), calls: new Set(), rules: new Set(), words: new Set(), messages: new Set(), tests: new Set(), files: new Set() });
    return e;
  };
  for (const [id, scr] of Object.entries(model.screens)) {
    const folder = `frontend/screens/${id}/`;
    entry(id).files.add(folder);
    for (const e of elementsOf(scr)) { entry(e).files.add(folder); entry(e).screens.add(id); }
  }
  for (const [name, c] of Object.entries(model.calls)) entry(name).files.add(`shared/calls/${c.area}/${name}.ts`);
  for (const name of Object.keys(model.components)) entry(name).files.add(`frontend/kit/${name}.tsx`);
  for (const id of [...Object.keys(model.things), ...Object.keys(model.shared), ...Object.keys(model.rules), ...Object.keys(model.messages)]) entry(id);
  for (const [name, t] of Object.entries(model.things)) for (const f of Object.keys(t.fields)) entry(`${name}.${f}`);
  for (const words of Object.values(model.words)) for (const key of Object.keys(words)) entry(key);
  const exists = targetExists(model);
  for (const ref of referencesOf(model)) {
    if (!exists(ref)) continue;
    const e = entry(ref.to.replace('|', '.'));
    if (ref.screen) { e.screens.add(ref.screen); if (ref.from in model.screens[ref.screen]!.tests) e.tests.add(ref.from); }
    if (ref.from in model.calls) e.calls.add(ref.from);
    if (ref.from in model.rules) e.rules.add(ref.from);
    if (ref.from in model.messages) e.messages.add(ref.from);
    if (ref.from.startsWith('word ')) e.words.add(ref.from.slice(5));
  }
  const listed = ([id, e]: [string, Entry]) => [id, Object.fromEntries(KEYS.map((k) => [k, [...e[k]].sort()]))] as [string, UsesIndex[string]];
  return Object.fromEntries([...sets].sort(([a], [b]) => (a < b ? -1 : 1)).map(listed));
}
