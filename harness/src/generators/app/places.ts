/** Where each screen's route file goes, and what the bar holds (design 3.2 "Moving around", PLAN section 2 row 3). */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { HarnessError, samePathKey } from '../../core/index.ts';
import { compare, sortedKeys } from '../shared/text.ts';

export const BAR_LIMIT = 5;
/** a side menu and a hub (navigation.kind) */
const LIST_LIMIT = 8;

/** First parts of a path that the app server or the web export already use (runtime/contract.ts, "The app server"). */
const TAKEN = new Set(['api', 'files', 'debug', 'assets', 'index', '_expo', '_health', '_log', '__test', '__demo', '__kit', '__not-built', '_layout', '_sitemap']);

export interface Place {
  screen: ScreenModel;
  route: string;
  path: string; // the path that really opens the screen
  file: string; // app/tasks/[task_id].tsx
  values: string[]; // names of the values in the path
}

export function screensInOrder(model: AppModel): ScreenModel[] {
  return sortedKeys(model.screens).map((id) => model.screens[id]!);
}

/** role name -> screen IDs in bar order, only real screens. Empty when the app has no bar. */
export function barPlaces(model: AppModel): Record<string, string[]> {
  if (model.look.navigation.kind === 'none') return {};
  const places: Record<string, string[]> = {};
  for (const id of sortedKeys(model.roles)) {
    const role = model.roles[id]!;
    const chosen = model.look.navigation.places;
    const own = chosen[id] ?? chosen[role.name] ?? role.main_places;
    const screens = [...new Set(own)].filter((screen) => Object.hasOwn(model.screens, screen));
    const most = model.look.navigation.kind === 'bottom-bar' ? BAR_LIMIT : LIST_LIMIT;
    if (screens.length > most) {
      throw new HarnessError('not_valid', `The bar of "${role.name}" has ${screens.length} places; ${most} is the most a phone can show. Take places out of look.navigation.`, { role: id, screens });
    }
    if (screens.length) places[role.name] = screens;
  }
  return places;
}

export function mainScreens(model: AppModel): Set<string> {
  return new Set(Object.values(barPlaces(model)).flat());
}

/** One segment of a book path as a file or folder name Expo Router reads as plain text. */
function plainSegment(segment: string, first: boolean): string {
  const clean = segment.normalize('NFC').replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-+|-+$/g, '') || 'page';
  return clean === 'index' || clean === '_layout' || (first && TAKEN.has(clean)) ? `${clean}-page` : clean;
}

export function placeOf(screen: ScreenModel, inBar: boolean): Place {
  const values: string[] = [];
  const path: string[] = [];
  const folders: string[] = [];
  for (const segment of screen.path.split('/').filter(Boolean)) {
    const value = /^:([A-Za-z_][A-Za-z0-9_]*)$/.exec(segment) ?? /^\{([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(segment);
    if (value) {
      values.push(value[1]!);
      path.push(`:${value[1]!}`);
      folders.push(`[${value[1]!}]`);
    } else {
      const plain = plainSegment(segment, folders.length === 0);
      path.push(plain);
      folders.push(plain);
    }
  }
  const inside = folders.length ? folders.join('/') : 'index';
  return { screen, route: screen.name, path: `/${path.join('/')}`, file: `app/${inBar ? '(main)/' : ''}${inside}.tsx`, values };
}

/** Every screen's place. Two screens that would answer the same address are refused, with both names. */
export function placesOf(model: AppModel): Place[] {
  const main = mainScreens(model);
  const byAddress = new Map<string, string>();
  const byName = new Map<string, string>();
  return screensInOrder(model).map((screen) => {
    const place = placeOf(screen, main.has(screen.id));
    // `/a/:x` and `/a/:y` are one address; the Mac disk ignores case.
    const address = samePathKey(`app${place.path.replace(/:[^/]+/g, ':')}`);
    const other = byAddress.get(address);
    if (other) throw new HarnessError('not_valid', `${other} and ${screen.id} have the same path ${place.path}. Give one of them another path.`, { screens: [other, screen.id] });
    byAddress.set(address, screen.id);
    const twin = byName.get(place.route);
    if (twin) throw new HarnessError('not_valid', `${twin} and ${screen.id} have the same route name ${place.route}. Give one of them another name.`, { screens: [twin, screen.id] });
    byName.set(place.route, screen.id);
    return place;
  });
}

/** Screens this one may open: its buttons, their other ways, its failures and its moments. */
export function jumpsOf(model: AppModel, screen: ScreenModel): string[] {
  const targets = new Set<string>();
  for (const action of Object.values(screen.actions)) {
    targets.add(action.leads_to);
    for (const way of action.other_ways) targets.add(way.leads_to);
    for (const failure of Object.values(action.failures)) targets.add(failure.leads_to);
  }
  for (const moment of Object.values(screen.moments)) targets.add(moment.leads_to);
  return [...targets].filter((id) => Object.hasOwn(model.screens, id)).sort(compare);
}

/** The screens a sentence of the book names, in the order it names them. */
export function namedScreens(model: AppModel, text: string): ScreenModel[] {
  return [...text.matchAll(/SCR-[A-Z]?\d+/g)].flatMap(([id]) => (Object.hasOwn(model.screens, id) ? [model.screens[id]!] : []));
}
