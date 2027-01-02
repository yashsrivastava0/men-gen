/** Route files, layouts and shared/generated/routes.ts (design 2.7; the forms are fixed in PLAN section 4). */
import { posix } from 'node:path';
import type { AppModel, FieldType, ScreenModel } from '../../contracts/index.ts';
import { block, file, ident, property, quote, sortedKeys, union } from '../shared/text.ts';
import { exportsFrom, imports } from './code.ts';
import { barPlaces, jumpsOf, mainScreens, namedScreens, placesOf, screensInOrder } from './places.ts';
import type { Place } from './places.ts';

// The same shapes as RouteSpec and NavigationSpec of template/runtime/contract.ts; the generated file is checked against those.
interface Need { name: string; type: FieldType; required: boolean }
interface RouteSpec {
  screen: string; name: string; title: string; path: string; needs: Need[]; roles: string[];
  signIn: ScreenModel['sign_in']; fallback: string | null; main: boolean; jumps: string[]; whenMissingKey?: string;
}
interface NavigationSpec {
  kind: 'bottom-bar' | 'side-menu' | 'hub' | 'none'; places: Record<string, string[]>; barOn: string[]; first: Record<string, string>; start: string;
}

export function needsOf(place: Place): Need[] {
  const needs: Need[] = place.screen.needs.map(({ name, type, required }) => ({ name, type, required: required || place.values.includes(name) }));
  for (const name of place.values) if (!needs.some((need) => need.name === name)) needs.push({ name, type: 'id', required: true });
  return needs;
}

/** The screen the app opens when nobody is signed in. */
export function startScreen(model: AppModel): ScreenModel | null {
  const all = screensInOrder(model);
  const open = (screen: ScreenModel) => screen.sign_in !== 'needed' && !screen.needs.some((need) => need.required);
  const firsts = sortedKeys(model.roles).flatMap((id) => {
    const first = model.roles[id]!.first_screen;
    return first && Object.hasOwn(model.screens, first) ? [model.screens[first]!] : [];
  });
  return firsts.find(open)
    ?? firsts.flatMap((first) => namedScreens(model, first.not_allowed)).find(open)
    ?? all.find((screen) => screen.sign_in === 'not_needed' && open(screen))
    ?? all.find(open) ?? firsts[0] ?? all[0] ?? null;
}

function fallbackOf(model: AppModel, screen: ScreenModel, main: Set<string>): string | null {
  if (main.has(screen.id) || startScreen(model)?.id === screen.id) return null;
  const usable = (other: ScreenModel) => other.id !== screen.id
    && other.needs.every((need) => !need.required || screen.needs.some((own) => own.name === need.name));
  const from = screen.opened_from.flatMap((id) => (Object.hasOwn(model.screens, id) ? [model.screens[id]!] : []));
  return [...namedScreens(model, screen.back), ...from].find(usable)?.name ?? null;
}

/** Roles of the book none of whose pages are in the model (a book written in part). They must not land on another role's page. */
export function rolesWithoutScreen(model: AppModel): string[] {
  const bar = barPlaces(model);
  return sortedKeys(model.roles).filter((id) => {
    const role = model.roles[id]!;
    return !bar[role.name]?.length && ![role.first_screen, ...role.main_places].some((screen) => screen && Object.hasOwn(model.screens, screen));
  }).map((id) => model.roles[id]!.name);
}

/** The route of the "not built yet" page, or null when every role has a page. No screen of the book can have this name twice. */
export function notBuiltRoute(model: AppModel): string | null {
  if (!screensInOrder(model).length || !rolesWithoutScreen(model).length) return null;
  const taken = new Set(screensInOrder(model).map((screen) => screen.name));
  let name = 'not_built_yet';
  while (taken.has(name)) name += '_';
  return name;
}

export function navigationOf(model: AppModel): NavigationSpec {
  const names = (ids: string[]) => ids.flatMap((id) => (Object.hasOwn(model.screens, id) ? [model.screens[id]!.name] : []));
  const bar = barPlaces(model);
  const main = mainScreens(model);
  const start = startScreen(model);
  const notBuilt = notBuiltRoute(model);
  const without = rolesWithoutScreen(model);
  const first: Record<string, string> = {};
  for (const id of sortedKeys(model.roles)) {
    const role = model.roles[id]!;
    const name = notBuilt && without.includes(role.name) ? notBuilt : names([role.first_screen ?? '', ...(bar[role.name] ?? []), ...role.main_places, start?.id ?? ''])[0];
    if (name) first[role.name] = name;
  }
  return {
    kind: main.size ? model.look.navigation.kind : 'none',
    places: Object.fromEntries(Object.entries(bar).map(([role, ids]) => [role, names(ids)])),
    barOn: main.size ? names([...new Set(model.look.navigation.bar_on)].filter((id) => !main.has(id))) : [],
    first,
    start: start?.name ?? '',
  };
}

const VALUE_TYPES: Partial<Record<FieldType, string>> = { whole_number: 'number', number: 'number', yes_no: 'boolean', money: 'unknown', place: 'unknown', record: 'unknown' };

/** The values a page may be handed for a choice: those its own call takes, else those of the page it hands the choice on to. */
export function choicesHanded(model: AppModel, screen: ScreenModel, name: string, seen: string[] = []): string[] {
  const actions = Object.values(screen.actions);
  const from = (record: Record<string, string>): string[] => Object.entries(record).filter(([, source]) => source === `route.${name}` || source === name).map(([to]) => to);
  const own = actions.flatMap((a) => from(a.sends).flatMap((field) => model.calls[a.call]?.in[field]?.choices ?? []));
  if (own.length) return [...new Set(own)];
  const on = actions.flatMap((a) => {
    const next = model.screens[a.leads_to];
    return next && !seen.includes(next.id) ? from(a.hands_over).flatMap((need) => choicesHanded(model, next, need, [...seen, screen.id])) : [];
  });
  return [...new Set(on)];
}

/** A choice handed from page to page is one of the values its call takes: as plain text every page had to turn it back. */
function valueType(model: AppModel, screen: ScreenModel, need: Need): string {
  const choices = need.type === 'choice' ? choicesHanded(model, screen, need.name) : [];
  return choices.length ? union(choices) : VALUE_TYPES[need.type] ?? 'string';
}

/** The word for the sentence the book quotes in `when_missing`; only a page that needs a value can miss one. */
function missingWord(model: AppModel, place: Place): string | undefined {
  if (!needsOf(place).some((need) => need.required)) return undefined;
  const { screen } = place;
  const words = model.words[model.app.languages[0] ?? ''] ?? {};
  const own = `${screen.name}.when_missing`;
  if (Object.hasOwn(words, own)) return own;
  const quoted = [...screen.when_missing.matchAll(/[“"]([^”"]+)[”"]/g)].map((match) => match[1]!.trim());
  // Without its value a sentence with a hole would be shown broken, so only whole ones count.
  const keys = sortedKeys(words).filter((key) => words[key]!.placeholders.length === 0);
  for (const text of quoted) {
    const same = keys.filter((key) => words[key]!.text.trim() === text);
    const key = same.find((one) => one.startsWith(`${screen.name}.`)) ?? same[0];
    if (key) return key;
  }
  return undefined;
}

export function routesFile(model: AppModel): string {
  const main = mainScreens(model);
  const places = placesOf(model);
  const routes: Record<string, RouteSpec> = {};
  const jumps: Record<string, string[]> = {};
  for (const place of places) {
    const { screen } = place;
    jumps[place.route] = jumpsOf(model, screen).map((id) => model.screens[id]!.name);
    routes[place.route] = {
      screen: screen.id, name: ident(place.route), title: screen.title, path: place.path, needs: needsOf(place),
      roles: screen.who.map((who) => model.roles[who]?.name ?? who), signIn: screen.sign_in,
      fallback: fallbackOf(model, screen, main), main: main.has(screen.id), jumps: jumps[place.route]!, whenMissingKey: missingWord(model, place),
    };
  }
  const notBuilt = notBuiltRoute(model);
  if (notBuilt) {
    jumps[notBuilt] = [];
    routes[notBuilt] = {
      screen: NOT_BUILT_ID, name: notBuilt, title: NOT_BUILT_TITLE, path: NOT_BUILT_PATH, needs: [], roles: [], signIn: 'either',
      fallback: null, main: false, jumps: [],
    };
  }
  const values = places.map((place) => {
    const fields = needsOf(place).map((need) => `${property(need.name)}${need.required ? '' : '?'}: ${valueType(model, place.screen, need)}`);
    return `  ${ident(place.route)}: ${fields.length ? `{ ${fields.join('; ')} }` : 'Record<never, never>'};`;
  });
  return file([
    imports('type { NavigationSpec, RouteSpec }', '../../runtime/contract'),
    '',
    `export type RouteName = ${union([...places.map((place) => place.route), ...(notBuilt ? [notBuilt] : [])])};`,
    '',
    '/** What each screen needs to open. The screen gets it as its props. */',
    'export interface RouteValues {',
    ...values,
    ...(notBuilt ? [`  ${notBuilt}: Record<never, never>;`] : []),
    '}',
    '',
    `export const routes: Record<RouteName, RouteSpec> = ${block(routes)};`,
    '',
    `export const navigation: NavigationSpec = ${block(navigationOf(model))};`,
    '',
    '/** The screens each screen may open. */',
    `export const jumps: Record<RouteName, RouteName[]> = ${block(jumps)};`,
  ]);
}

/** Every file under app/. */
export function routeFiles(model: AppModel): Map<string, string> {
  const out = new Map<string, string>();
  const places = placesOf(model);
  // The class names of the theme (bg-main, p-4 …) exist only where the styles of global.css are loaded.
  out.set('app/_layout.tsx', file(["import '../global.css';", exportsFrom('{ AppRoot as default }', '@runtime/shell')]));
  if (mainScreens(model).size) out.set('app/(main)/_layout.tsx', file([exportsFrom('{ MainPlaces as default }', '@runtime/shell')]));
  for (const place of places) {
    const screen = posix.relative(posix.dirname(place.file), `frontend/screens/${place.screen.id}/Screen`);
    out.set(place.file, file([
      imports('{ screenRoute }', '@runtime/shell'),
      imports('Screen', screen),
      `export default screenRoute(${quote(place.route)}, Screen);`,
    ]));
  }
  // A screen whose own path is `/` is the index; a second file for `/` would hide one of the two.
  if (!places.some((place) => place.path === '/')) out.set('app/index.tsx', file([exportsFrom('{ StartScreen as default }', '@runtime/shell')]));
  const notBuilt = notBuiltRoute(model);
  if (notBuilt) out.set(`app${NOT_BUILT_PATH}.tsx`, notBuiltFile(model, notBuilt));
  out.set('app/+not-found.tsx', file([exportsFrom('{ NotFoundScreen as default }', '@runtime/shell')]));
  out.set('app/__kit.tsx', galleryFile(model));
  return out;
}

const NOT_BUILT_ID = 'not_built_yet';
const NOT_BUILT_PATH = '/__not-built';
const NOT_BUILT_TITLE = 'Not built yet';

/** Where a role lands whose pages the book does not hold yet: says so, and leads to the page everybody can open. */
function notBuiltFile(model: AppModel, route: string): string {
  const start = startScreen(model);
  const open = start && start.sign_in !== 'needed' && !start.needs.some((need) => need.required);
  const own = (name: string) => Object.hasOwn(model.components, name);
  const pieces = ['ButtonBase', 'Screen', 'Txt'].filter((name) => name !== 'ButtonBase' || open);
  const line = (names: string[], from: string) => (names.length ? [imports(`{ ${names.map((name) => (name === 'Screen' ? 'Screen as Page' : name)).join(', ')} }`, from)] : []);
  return file([
    ...line(pieces.filter((name) => !own(name)), '@kit'),
    ...line(pieces.filter(own), '../frontend/base'),
    ...(open ? [imports('{ go }', '@runtime')] : []),
    imports('{ screenRoute }', '@runtime/shell'),
    '',
    'function NotBuilt() {',
    '  return (',
    `    <Page testID="${NOT_BUILT_ID}.page">`,
    `      <Txt role="title" heading={1}>{${quote(NOT_BUILT_TITLE)}}</Txt>`,
    '      <Txt>{"The pages for your part of this app are not built yet."}</Txt>',
    ...(open ? [`      <ButtonBase testID="${NOT_BUILT_ID}.start" label="Open the start page" onPress={() => go.${start.name}({})} />`] : []),
    '    </Page>',
    '  );',
    '}',
    '',
    `export default screenRoute(${quote(route)}, NotBuilt);`,
  ]);
}

/** Every component in every declared state, on one page. The shell shows it only in preview and test builds. */
function galleryFile(model: AppModel): string {
  const names = sortedKeys(model.components).map(ident);
  return file([
    imports('{ kitGallery }', '@runtime/shell'),
    imports('{ Around, readyParts }', '../frontend/base/gallery'),
    ...names.map((name) => imports(`* as ${name}`, `../frontend/kit/${name}`)),
    '',
    'export default kitGallery([',
    ...names.map((name) => `  { name: ${quote(name)}, states: ${block(model.components[name]!.states, '  ')}, part: ${name} },`),
    '  // the ready parts every app has, drawn in this look',
    '  ...readyParts,',
    '], Around);',
  ]);
}
