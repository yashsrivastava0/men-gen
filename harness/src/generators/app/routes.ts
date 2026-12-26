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
  signIn: ScreenModel['sign_in']; fallback: string | null; main: boolean; jumps: string[];
}
interface NavigationSpec {
  kind: 'bottom-bar' | 'none'; places: Record<string, string[]>; barOn: string[]; first: Record<string, string>; start: string;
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

export function navigationOf(model: AppModel): NavigationSpec {
  const names = (ids: string[]) => ids.flatMap((id) => (Object.hasOwn(model.screens, id) ? [model.screens[id]!.name] : []));
  const bar = barPlaces(model);
  const main = mainScreens(model);
  const start = startScreen(model);
  const first: Record<string, string> = {};
  for (const id of sortedKeys(model.roles)) {
    const role = model.roles[id]!;
    const name = names([role.first_screen ?? '', ...(bar[role.name] ?? []), start?.id ?? ''])[0];
    if (name) first[role.name] = name;
  }
  return {
    kind: main.size ? 'bottom-bar' : 'none',
    places: Object.fromEntries(Object.entries(bar).map(([role, ids]) => [role, names(ids)])),
    barOn: main.size ? names([...new Set(model.look.navigation.bar_on)].filter((id) => !main.has(id))) : [],
    first,
    start: start?.name ?? '',
  };
}

const VALUE_TYPES: Partial<Record<FieldType, string>> = { whole_number: 'number', number: 'number', yes_no: 'boolean', money: 'unknown', place: 'unknown', record: 'unknown' };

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
      fallback: fallbackOf(model, screen, main), main: main.has(screen.id), jumps: jumps[place.route]!,
    };
  }
  const values = places.map((place) => {
    const fields = needsOf(place).map((need) => `${property(need.name)}${need.required ? '' : '?'}: ${VALUE_TYPES[need.type] ?? 'string'}`);
    return `  ${ident(place.route)}: ${fields.length ? `{ ${fields.join('; ')} }` : 'Record<never, never>'};`;
  });
  return file([
    imports('type { NavigationSpec, RouteSpec }', '../../runtime/contract'),
    '',
    `export type RouteName = ${union(places.map((place) => place.route))};`,
    '',
    '/** What each screen needs to open. The screen gets it as its props. */',
    'export interface RouteValues {',
    ...values,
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
  out.set('app/_layout.tsx', file([exportsFrom('{ AppRoot as default }', '@runtime/shell')]));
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
  out.set('app/+not-found.tsx', file([exportsFrom('{ NotFoundScreen as default }', '@runtime/shell')]));
  out.set('app/__kit.tsx', galleryFile(model));
  return out;
}

/** Every component in every declared state, on one page. The shell shows it only in preview and test builds. */
function galleryFile(model: AppModel): string {
  const names = sortedKeys(model.components).map(ident);
  return file([
    imports('{ kitGallery }', '@runtime/shell'),
    ...names.map((name) => imports(`* as ${name}`, `../frontend/kit/${name}`)),
    '',
    'export default kitGallery([',
    ...names.map((name) => `  { name: ${quote(name)}, states: ${block(model.components[name]!.states, '  ')}, part: ${name} },`),
    ']);',
  ]);
}
