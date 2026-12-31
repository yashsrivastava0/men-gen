/** What a screen's result depends on, as one hash (design 7.15, 00 A11). A changed input makes the result stale. */
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel } from '../contracts/index.ts';
import { canonicalJson, exists, HarnessError, listFiles, sha256 } from '../core/index.ts';
import { callsOfScreen } from './book/index.ts';
import { isCode } from './deps.ts';
import { importsOf } from './house/imports.ts';
import { PLURAL_FORMS, sayCalls, wordsOf } from './house/words.ts';
import { exportsOf } from './names.ts';
import type { Resolver } from './resolve.ts';
import { openSource } from './source.ts';

const GENERATED = 'shared/generated/';

/** every app file reached from these through real imports; a file that only passes names on is followed by name */
export function reached(appDir: string, from: string[], resolver: Resolver): Set<string> {
  const seen = new Set<string>();
  const queue = [...from];
  while (queue.length) {
    const path = queue.pop()!;
    if (seen.has(path) || path.startsWith('runtime/') || !existsSync(join(appDir, path))) continue;
    seen.add(path);
    if (!isCode(path)) continue;
    for (const i of importsOf(openSource(path, readFileSync(join(appDir, path), 'utf8')))) {
      const target = resolver.resolve(path, i.module);
      if (!target || target === 'library') continue;
      const has = isCode(target) ? exportsOf(appDir, target, resolver) : null;
      if (has?.onlyPassesOn && !i.names.includes('*') && i.names.length) i.names.forEach((n) => queue.push(has.names.get(n) ?? target));
      else queue.push(target);
    }
  }
  return seen;
}

export async function fingerprint(appDir: string, model: AppModel, screenId: string, resolver: Resolver): Promise<string> {
  const screen = model.screens[screenId];
  if (!screen) throw new HarnessError('not_found', `There is no screen ${screenId} in the app model.`);
  const files = async (paths: Iterable<string>) => {
    const out: Record<string, string> = {};
    for (const p of [...new Set(paths)].sort()) if (await exists(join(appDir, p))) out[p] = sha256(await readFile(join(appDir, p)));
    return out;
  };
  const below = async (dir: string) => (await listFiles(join(appDir, dir))).map((f) => `${dir}/${f}`);
  // generated files are judged by the records they are made from: one new word must not make every screen stale
  const code = [...reached(appDir, await below(`frontend/screens/${screenId}`), resolver)].filter((p) => !p.startsWith(GENERATED));
  const calls = [...callsOfScreen(model, screen)].sort();
  const behind = [...reached(appDir, calls.map((c) => `shared/calls/${model.calls[c]!.area}/${c}.ts`), resolver)].filter((p) => !p.startsWith(GENERATED));
  const words = wordsOf({ model });
  const keys = new Set<string>([...Object.values(screen.parts), ...Object.values(screen.inputs), ...Object.values(screen.actions)].map((r) => r.word));
  for (const p of code.filter(isCode)) for (const call of sayCalls(openSource(p, await readFile(join(appDir, p), 'utf8')))) call.keys.forEach((k) => keys.add(k.text));
  Object.keys(words).filter((k) => k.startsWith(`${screen.name}.`)).forEach((k) => keys.add(k));
  for (const key of [...keys]) PLURAL_FORMS.forEach((form) => keys.add(`${key}.${form}`)); // a plain plural key draws one of these
  const pick = <T>(all: Record<string, T>, names: Iterable<string>) => Object.fromEntries([...names].filter((n) => n && all[n] !== undefined).map((n) => [n, all[n]]));
  const rules = [...screen.rules, ...Object.entries(model.rules).filter(([, r]) => r.screens.includes(screenId) || r.calls.some((c) => calls.includes(c))).map(([id]) => id)];
  return sha256(canonicalJson({
    screen, code: await files(code), behind: await files(behind), calls: pick(model.calls, calls), rules: pick(model.rules, rules),
    words: Object.fromEntries(Object.entries(model.words).map(([lang, w]) => [lang, pick(w, keys)])),
    look: model.look, things: model.things, roles: model.roles, languages: model.app.languages, money: [model.app.currency, model.app.country, model.app.story_day],
    shared: Object.fromEntries(Object.entries(model.shared).filter(([, v]) => v.read_by.includes(screenId) || v.written_by.includes(screenId))),
    demo: [model.demo, await files(await below('shared/demo'))],
    guard: await files([...(await below('app')).filter((p) => /_layout\.tsx$/.test(p)), 'shared/rules/gate.ts', 'shared/rules/state-keep.ts']),
    tests: await files(await below(`tests/${screenId}`)),
    runtime: await files([...(await below('runtime')), ...(await below('frontend/base')), 'package.json', 'babel.config.js', 'metro.config.js', 'app.config.ts']),
  }));
}
