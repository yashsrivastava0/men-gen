/** Every reference in the app model resolves and every name is safe in code and as a file name (checks B6 to B18, design 2.4). */
import type { AppModel, ScreenModel } from '../contracts/index.ts';
import { referencesOf, targetExists, type RefKind, type Reference } from './references.ts';

export interface ModelFinding { id: string; at: string; why: string }

const KIND_WORDS: Record<RefKind, string> = {
  screen: 'screen', group: 'group', thing: 'thing', field: 'field', call: 'call', call_in: 'call input', call_out: 'call output',
  call_error: 'call error', shared: 'shared value', shared_field: 'field of a shared value', rule: 'rule', message: 'message', word: 'word',
  component: 'component', element: 'part, input or button', mode: 'mode', layout: 'layout', asset: 'asset', role: 'role',
};
const RESERVED = new Set(('break case catch class const continue debugger default delete do else enum export extends false finally for function if import in '
  + 'instanceof new null return super switch this throw true try typeof var void while with yield let static await async implements interface package '
  + 'private protected public arguments eval').split(' '));
export const MAX_PLACES = 5;
/** A side menu and a hub hold more than a bar has room for. */
export const placesAtMost = (kind: AppModel['look']['navigation']['kind']): number => (kind === 'side-menu' || kind === 'hub' ? 8 : MAX_PLACES);

export const isSafeName = (name: string): boolean => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) && !RESERVED.has(name) && !(name in Object.prototype);
export const placeholdersIn = (text: string): string[] => [...new Set([...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]!))];
/** Two paths are one address when only the names of their values differ. */
export const samePath = (path: string): string => path.toLowerCase().replace(/\{[^}]+\}|:[^/]+/g, ':x').replace(/(.)\/$/, '$1');

export function missingReference(ref: Reference): ModelFinding {
  return {
    id: `ref.${ref.kind}`, at: ref.from,
    why: `${ref.from}, ${ref.at}, names the ${KIND_WORDS[ref.kind]} "${ref.to.replace('|', ': ')}", which does not exist. Add it first, or name one that exists.`,
  };
}

export function checkModel(model: AppModel): ModelFinding[] {
  const out: ModelFinding[] = [];
  const say = (id: string, at: string, why: string) => { out.push({ id, at, why }); };
  const exists = targetExists(model);
  for (const ref of referencesOf(model)) if (!exists(ref)) out.push(missingReference(ref));
  checkNames(model, say);
  checkOrders(model, say);
  checkPlaces(model, say);
  checkWords(model, say);
  checkJumps(model, say);
  const removed = new Set(model.removed);
  for (const id of allIds(model)) if (removed.has(id)) say('removed.again', id, `${id} was removed before and may never come back. Give the new record a new ID.`);
  return out;
}

type Say = (id: string, at: string, why: string) => void;

export function allIds(model: AppModel): string[] {
  const inner = (records: Record<string, { id: string }>) => Object.values(records).map((r) => r.id).filter(Boolean);
  return [
    ...Object.keys(model.screens), ...Object.keys(model.rules), ...Object.keys(model.messages), ...Object.keys(model.journeys),
    ...inner(model.things), ...inner(model.calls), ...inner(model.shared), ...inner(model.components),
    ...Object.values(model.screens).flatMap((scr) => [
      ...Object.keys(scr.parts), ...Object.keys(scr.inputs), ...Object.keys(scr.actions), ...Object.keys(scr.moments), ...Object.keys(scr.tests),
      ...Object.values(scr.actions).flatMap((a) => Object.keys(a.failures)),
    ]),
  ];
}

function checkNames(model: AppModel, say: Say): void {
  const names = (what: string, list: string[], where = '') => {
    const seen = new Map<string, string>();
    for (const name of list) {
      const at = where ? `${where}.${name}` : name;
      if (!isSafeName(name)) say('name.unsafe', at, `The ${what} name "${name}" cannot be used in code. Use letters, digits and _, start with a letter, and no word of the language.`);
      const other = seen.get(name.toLowerCase());
      if (other !== undefined) say('name.twice', at, `The ${what} names "${other}" and "${name}" are the same when upper and lower case are ignored. Rename one.`);
      seen.set(name.toLowerCase(), name);
    }
  };
  names('thing', Object.keys(model.things));
  names('call', Object.keys(model.calls));
  names('shared value', Object.keys(model.shared));
  names('component', Object.keys(model.components));
  names('route', Object.values(model.screens).map((scr) => scr.name));
  for (const [t, thing] of Object.entries(model.things)) names('field', Object.keys(thing.fields), t);
  for (const [t, value] of Object.entries(model.shared)) names('field', Object.keys(value.fields), t);
  const seen = new Map<string, string>();
  for (const id of allIds(model)) {
    const key = id.toLowerCase();
    if (seen.has(key)) say('id.twice', id, `The ID ${id} is used by two records. Every ID belongs to one record.`);
    seen.set(key, id);
  }
  for (const [id, scr] of Object.entries(model.screens)) {
    if (scr.id !== id) say('id.key', id, `The screen kept under ${id} calls itself ${scr.id}. Both must be the same.`);
    if (!/^[A-Za-z0-9-]+$/.test(id)) say('name.unsafe', id, `The screen ID "${id}" is no safe folder name.`);
  }
  const routes = new Map<string, string>();
  for (const scr of Object.values(model.screens)) {
    const other = routes.get(samePath(scr.path));
    if (other) say('route.twice', scr.id, `${scr.id} and ${other} have the same path ${scr.path}. Give one of them another path.`);
    routes.set(samePath(scr.path), scr.id);
  }
  const addresses = new Map<string, string>();
  for (const [name, call] of Object.entries(model.calls)) {
    const key = `${call.method} ${samePath(call.path)}`;
    const other = addresses.get(key);
    if (other) say('call.twice', name, `The calls ${name} and ${other} both answer ${call.method} ${call.path}. Give one of them another path.`);
    addresses.set(key, name);
  }
}

function checkOrders(model: AppModel, say: Say): void {
  const same = (at: string, what: string, order: string[], records: Record<string, unknown>) => {
    const keys = Object.keys(records);
    if (order.length !== keys.length || new Set(order).size !== order.length || order.some((k) => !(k in records))) {
      say('order', at, `The reading order of the ${what} of ${at} does not list each of them exactly once.`);
    }
  };
  for (const [n, t] of Object.entries(model.things)) {
    same(n, 'fields', t.field_order, t.fields);
    const states = new Set(t.states.map((x) => x.name));
    for (const m of t.moves) for (const end of [m.from, m.to]) {
      if (states.size && end && /^\w+$/.test(end) && !states.has(end)) say('state', n, `The move ${m.id} of ${n} names the state "${end}", which ${n} does not have.`);
    }
  }
  for (const [n, c] of Object.entries(model.calls)) { same(n, 'inputs', c.in_order, c.in); same(n, 'outputs', c.out_order, c.out); }
  for (const [n, v] of Object.entries(model.shared)) same(n, 'fields', v.field_order, v.fields);
  for (const scr of Object.values(model.screens)) {
    same(scr.id, 'parts', scr.order.parts, scr.parts);
    same(scr.id, 'inputs', scr.order.inputs, scr.inputs);
    same(scr.id, 'actions', scr.order.actions, scr.actions);
  }
}

function checkPlaces(model: AppModel, say: Say): void {
  for (const [id, role] of Object.entries(model.roles)) {
    if (role.main_places.length > MAX_PLACES) say('places', id, `${role.name} has ${role.main_places.length} main places. The bar holds at most ${MAX_PLACES}.`);
  }
  const most = placesAtMost(model.look.navigation.kind);
  for (const [role, places] of Object.entries(model.look.navigation.places)) {
    if (places.length > most) say('places', 'look', `The bar of ${role} has ${places.length} places. It holds at most ${most}.`);
  }
  const home = new Map<string, string>();
  for (const [id, group] of Object.entries(model.groups)) for (const scr of group.screens) {
    if (home.has(scr)) say('group.twice', scr, `${scr} is in the groups ${home.get(scr)} and ${id}. A screen belongs to one group.`);
    home.set(scr, id);
  }
  for (const scr of Object.values(model.screens)) {
    if (model.groups[scr.group] && home.get(scr.id) !== scr.group) say('group.list', scr.id, `${scr.id} says it is in group ${scr.group}, but that group does not list it.`);
  }
}

function checkWords(model: AppModel, say: Say): void {
  const [main = '', ...others] = model.app.languages;
  const first = model.words[main] ?? {};
  for (const lang of model.app.languages) {
    for (const [key, word] of Object.entries(model.words[lang] ?? {})) {
      if (placeholdersIn(word.text).sort().join() !== [...word.placeholders].sort().join()) {
        say('word.placeholders', key, `The word ${key} (${lang}) lists other placeholders than its text holds. List exactly the names in braces.`);
      }
    }
  }
  for (const lang of others) {
    const words = model.words[lang] ?? {};
    for (const [key, word] of Object.entries(first)) {
      const other = words[key];
      if (!other) say('word.language', key, `The word ${key} has no text in ${lang}. Every language needs every word.`);
      else if ([...other.placeholders].sort().join() !== [...word.placeholders].sort().join()) say('word.language', key, `The word ${key} has other placeholders in ${lang} than in ${main}.`);
    }
    for (const key of Object.keys(words)) if (!(key in first)) say('word.language', key, `The word ${key} exists in ${lang} but not in ${main}.`);
  }
}

/** A jump of a button gives every value its target needs (B8). Jumps of failures and messages cannot pass values (2.12). */
function checkJumps(model: AppModel, say: Say): void {
  const gives = (scr: ScreenModel, target: string, values: Record<string, string>, at: string) => {
    for (const need of model.screens[target]?.needs ?? []) {
      const own = target === scr.id || scr.needs.some((n) => n.name === need.name);
      if (need.required && !(need.name in values) && !own) say('jump.value', at, `${at} opens ${target} without the value "${need.name}", which ${target} needs. Add it to hands_over.`);
    }
  };
  for (const scr of Object.values(model.screens)) for (const [id, a] of Object.entries(scr.actions)) {
    gives(scr, a.leads_to, a.hands_over, id);
    for (const way of a.other_ways) gives(scr, way.leads_to, { ...a.hands_over, ...way.hands_over }, id);
  }
}
