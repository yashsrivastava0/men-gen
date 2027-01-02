/** The small data files: app, shared values, links and messages, phone texts, assets, and who uses what (design 2.7, 2.8, 2.6). */
import type { AppModel, SharedRecord, UsesIndex } from '../../contracts/index.ts';
import { canonicalJson, personThing } from '../../core/index.ts';
import { block, compare, constant, doc, file, fileName, ident, ordered, property, sortedEntries, sortedKeys, union, importLine } from '../shared/text.ts';
import { typeOf } from './fields.ts';
import { reloadFacts } from './reload.ts';

type Out = Map<string, string | Uint8Array>;

export function factOutputs(model: AppModel, out: Out): void {
  const { name, slug, scheme, languages, currency, country, story_day: storyDay } = model.app;
  out.set('shared/generated/app.ts', file([
    importLine('{ AppSpec }', '../../runtime/contract', true), '',
    constant('app', 'AppSpec', { name, slug, scheme, languages, currency, country, storyDay, modelVersion: model.model_version, standIn: /stand.?in/i.test(model.source.label), person: personThing(model) ?? undefined }),
  ]));
  out.set('shared/generated/shared-values.ts', sharedFile(model));
  out.set('shared/generated/links.ts', linksFile(model));
  out.set('shared/generated/phone.json', canonicalJson(Object.fromEntries(sortedEntries(model.phone).map(([ability, phone]) => [ability, { iphone: phone.iphone, android: phone.android, text: phone.asks_with, part: phone.expo_part }]))));
  out.set('shared/generated/uses.json', canonicalJson(usesOf(model)));
  assetIndex(model, out);
  plurals(languages, out);
}

/**
 * The phone's JavaScript engine has no Intl.PluralRules (design 3: words), so "1 task, 3 tasks" would follow English in
 * every language. The phone's build puts the rules in for the app's languages; the browser has its own.
 */
function plurals(languages: string[], out: Out): void {
  const bases = [...new Set(languages.map((tag) => tag.split(/[-_]/)[0]!.toLowerCase()).filter((base) => /^[a-z]{2,3}$/.test(base)))].sort(compare);
  out.set('shared/generated/plurals.ts', file(['// the browser knows the plural rules of every language itself', 'export {};']));
  out.set('shared/generated/plurals.native.ts', file([
    "import '@formatjs/intl-pluralrules/polyfill.js';",
    ...bases.map((base) => `import '@formatjs/intl-pluralrules/locale-data/${base}.js';`),
    'export {};',
  ]));
}

function sharedFile(model: AppModel): string {
  const rows = sortedEntries(model.shared);
  const fieldsOf = (value: SharedRecord) => ordered(value.fields, value.field_order).map((key) => [key, value.fields[key]!] as const);
  const specs = Object.fromEntries(rows.map(([name, value]) => [ident(name), {
    name, fields: Object.fromEntries(fieldsOf(value).map(([key, field]) => [key, { type: field.type, many: field.many }])),
    keptIn: value.kept_in, owner: value.owner, emptyOn: value.empty_on, reloadOn: value.reload_on, ...reloadFacts(model, value),
  }]));
  const types = rows.flatMap(([name, value]) => [
    ...doc(value.means, '  '), `  ${name}: {`,
    ...fieldsOf(value).flatMap(([key, field]) => {
      const thing = Object.hasOwn(model.things, field.refers_to) ? field.refers_to : '';
      const type = typeOf({ type: field.type, choices: field.choices, limits: '', unit: '', thing });
      return [...doc(field.means, '    '), `    ${property(key)}: ${field.many ? `(${type})[]` : `${type} | null`};`];
    }), '  };',
  ]);
  return file([
    importLine('{ SharedSpec }', '../../runtime/contract', true),
    ...(types.some((line) => line.includes('IdOf<')) ? [importLine('{ IdOf }', './types/ids', true)] : []), '',
    `export type SharedName = ${union(rows.map(([name]) => name))};`,
    'export interface SharedTypes {', ...types, '}', '',
    `export const sharedSpecs: Record<SharedName, SharedSpec> = ${block(specs)};`,
  ]);
}

function linksFile(model: AppModel): string {
  const route = (screen: string) => model.screens[screen]?.name ?? '';
  const messages = sortedEntries(model.messages).map(([id, message]) => ({
    id, channel: message.channel, textKey: message.text_key, opens: route(message.opens), withValues: message.with_values, switch: message.switch,
  }));
  const links = sortedEntries(model.screens).flatMap(([, screen]) => screen.from_outside.map((from) => ({ from, route: screen.name, path: screen.path })));
  return file([importLine('{ LinkSpec, MessageSpec }', '../../runtime/contract', true), '', constant('messages', 'MessageSpec[]', messages), constant('links', 'LinkSpec[]', links)]);
}

/** `inputs/pictures/leaf.PNG` as ast_01 -> `ast_01.png` */
export function assetFile(id: string, path: string): string {
  const ending = /\.([A-Za-z0-9]{1,8})$/.exec(path)?.[1]?.toLowerCase();
  return `shared/generated/assets/${fileName(id)}${ending ? `.${ending}` : ''}`;
}

function assetIndex(model: AppModel, out: Out): void {
  const assets = sortedEntries(model.assets).filter(([, asset]) => asset.may_ship === 'yes');
  out.set('shared/generated/assets/catalogue.json', canonicalJson(assets.map(([id, asset]) => ({ id, kind: asset.kind, title: asset.title, licence: asset.licence, source: asset.source, file: assetFile(id, asset.file).split('/').pop() }))));
  out.set('shared/generated/assets/index.ts', file([
    'const files = {',
    ...assets.map(([id, asset]) => `  ${property(id)}: require('./${assetFile(id, asset.file).split('/').pop()}') as unknown,`), '};', '',
    `export type AssetId = ${union(assets.map(([id]) => id))};`,
    '/** The picture, movement or sound with this id, as the app bundler gives it. */',
    'export function asset(id: AssetId): unknown {', '  return (files as Record<string, unknown>)[id];', '}',
  ]));
}

/** For each ID: the records that name it, and its own hand-written files. */
export function usesOf(model: AppModel): UsesIndex {
  const known = new Set<string>([
    ...Object.keys(model.screens), ...Object.keys(model.calls), ...Object.keys(model.things), ...Object.keys(model.shared), ...Object.keys(model.rules),
    ...Object.keys(model.messages), ...Object.keys(model.components), ...Object.keys(model.assets), ...Object.keys(model.words[model.app.languages[0] ?? ''] ?? {}),
    ...Object.values(model.screens).flatMap((screen) => [...Object.keys(screen.parts), ...Object.keys(screen.inputs), ...Object.keys(screen.actions)]),
  ]);
  const uses: UsesIndex = {};
  const at = (id: string) => (uses[id] ??= { screens: [], calls: [], rules: [], words: [], messages: [], tests: [], files: [] });
  const scan = (value: unknown, kind: 'screens' | 'calls' | 'rules' | 'words' | 'messages' | 'tests', who: string) => {
    const found = new Set<string>();
    for (const token of JSON.stringify(value).match(/[A-Za-z0-9_][A-Za-z0-9_.-]*/g) ?? []) {
      const parts = token.replace(/\.+$/, '').split('.');
      for (let n = parts.length; n > 0; n--) { const id = parts.slice(0, n).join('.'); if (known.has(id)) { found.add(id); break; } }
    }
    for (const id of found) if (id !== who) at(id)[kind].push(who);
  };
  for (const id of [...known].sort(compare)) at(id);
  for (const id of sortedKeys(model.screens)) {
    const { tests, ...screen } = model.screens[id]!;
    scan(screen, 'screens', id);
    for (const test of sortedKeys(tests)) scan(tests[test], 'tests', test);
    at(id).files.push(`frontend/screens/${id}/Screen.tsx`);
  }
  for (const [name, call] of sortedEntries(model.calls)) { scan(call, 'calls', name); at(name).files.push(`shared/calls/${call.area}/${name}.ts`); }
  for (const [id, rule] of sortedEntries(model.rules)) scan(rule, 'rules', id);
  for (const [id, message] of sortedEntries(model.messages)) scan(message, 'messages', id);
  for (const [key, word] of sortedEntries(model.words[model.app.languages[0] ?? ''] ?? {})) scan({ at: word.at }, 'words', key);
  for (const name of sortedKeys(model.components)) at(name).files.push(`frontend/kit/${name}.tsx`);
  return uses;
}
