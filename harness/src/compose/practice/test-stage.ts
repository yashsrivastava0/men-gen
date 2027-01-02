/** The demo person of a screen's tests, and for each value the screen needs a row that this person may see. */
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { needsOf } from '../../generators/app/routes.ts';
import { placesOf } from './once.ts';
import { demoSets } from './once.ts';
import { personThing, scopeOf, seesAll, stateField } from './sense.ts';

export interface Row { thing: string; values: Record<string, unknown> }
export type Pick = (thing: string, not?: string | null) => Row | undefined;
export interface Stage { user: string | null; pick: Pick; values: Record<string, unknown>; rows?: Record<string, Record<string, unknown>[]> }

export const needsOfScreen = (model: AppModel, id: string) => needsOf(placesOf(model).find((p) => p.screen.id === id)!);

/**
 * The demo person who has one of these roles (else the first person), and the rows that person may see. With `not`, another
 * one than that, best one who belongs somewhere else, so that other rows are seen. With `alone`, best one who belongs
 * nowhere yet, for a screen that makes or joins a group.
 */
export function demoPerson(model: AppModel, who: string[], not = '', alone = false): { id: string; pick: Pick; visible: (thing: string, not?: string | null) => Row[] } {
  const rows: Row[] = demoSets(model).sets.typical;
  const person = personThing(model);
  const roles = who.map((r) => model.roles[r]?.name.toLowerCase());
  const before = rows.find((r) => r.thing === person && r.values['id'] === not);
  const record = model.things[person ?? ''];
  const links = Object.entries(record?.fields ?? {}).filter(([, f]) => f.type === 'reference').map(([name]) => name);
  const apart = (r: Row) => !!before && links.some((name) => r.values[name] !== before.values[name]);
  const state = record ? stateField(record) : null;
  const gone = (r: Row) => !!state && /^(deleted|removed|gone)$/.test(String(r.values[state]));
  const others = rows.filter((r) => r.thing === person && r !== before && (!before || !gone(r)));
  const nowhere = (r: Row) => alone && links.every((name) => r.values[name] === null || r.values[name] === undefined);
  const people = [...others.filter(nowhere), ...others.filter((r) => !nowhere(r) && apart(r)), ...others.filter((r) => !nowhere(r) && !apart(r))];
  const fits = (r: Row) => Object.values(r.values).some((v) => typeof v === 'string' && roles.includes(v.toLowerCase()));
  // nobody else has the role: another person could not open this page, so there is no other one
  const found = people.find(fits) ?? (before && fits(before) ? undefined : people[0]);
  const visible = (thing: string, not: string | null = null): Row[] => {
    const record = model.things[thing];
    if (!record) return [];
    const scope = seesAll(model, thing, who) ? null : scopeOf(model, thing);
    const state = stateField(record);
    return rows.filter((r) => r.thing === thing && (!scope || !found || r.values[scope.field] === (scope.mine ? found.values[scope.mine] : found.values['id']))
      && (!state || !/^(deleted|removed|gone)$/.test(String(r.values[state]))) && (!state || !not || r.values[state] !== not));
  };
  return { id: String(found?.values['id'] ?? ''), pick: (thing, not = null) => visible(thing, not)[0], visible };
}

/**
 * A value that only the phone keeps (the key of a link that was followed), as a demo row has it: best from a row that is
 * not this person's own, for that is what one comes to hold from somebody else.
 */
export function keptValue(model: AppModel, user: string | null, ref: string): string | undefined {
  const [thing = '', field = ''] = ref.split('.');
  const rows: Row[] = demoSets(model).sets.typical;
  const person = personThing(model);
  const me = rows.find((r) => r.thing === person && r.values['id'] === user);
  const links = Object.entries(model.things[person ?? '']?.fields ?? {}).filter(([, f]) => f.type === 'reference').map(([name]) => me?.values[name]);
  const mine = new Set([user, ...links].filter((v): v is string => typeof v === 'string' && v !== ''));
  const start = model.things[thing]?.states.find((x) => x.start)?.name;
  const state = model.things[thing] ? stateField(model.things[thing]!) : null;
  const has = rows.filter((r) => r.thing === thing && typeof r.values[field] === 'string' && r.values[field] !== '');
  const rank = (r: Row) => (Object.values(r.values).some((v) => mine.has(v as string)) ? 2 : 0) + (state && start && r.values[state] !== start ? 1 : 0);
  return has.sort((a, b) => rank(a) - rank(b))[0]?.values[field] as string | undefined;
}

/** A demo row for a value named like a thing's ID: `class_id` asks for a GymClass too when no thing is called a class. */
export function demoIdFor(model: AppModel, pick: Pick, name: string): unknown {
  const thing = thingNamed(model, name);
  return thing ? pick(thing)?.values['id'] : undefined;
}

/** A demo value for a need that is no ID (the chosen `size`): a call takes a value of that name and says whose field it is. */
function demoFieldFor(model: AppModel, pick: Pick, name: string): unknown {
  const ref = Object.keys(model.calls).sort().map((call) => model.calls[call]!.in[name]?.ref ?? '').find((r) => r.includes('.'));
  const [thing = '', field = ''] = ref?.split('.') ?? [];
  return pick(thing)?.values[field] ?? undefined;
}

function thingNamed(model: AppModel, name: string): string | undefined {
  const wanted = name.replace(/_?id$/, '');
  const names = Object.keys(model.things).sort().map((t): [string, string] => [t, t.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()]);
  return (names.find(([, snake]) => snake === wanted) ?? names.find(([, snake]) => snake.split('_').at(-1) === wanted))?.[0];
}

/**
 * The values of a screen that was opened for a record, with another record of the same kind in its place, for a second
 * look at other data. Null when the screen is opened for no record, or this person has only the one.
 */
export function otherRecords(model: AppModel, s: ScreenModel, values: Record<string, unknown>): Record<string, unknown> | null {
  const { visible } = demoPerson(model, s.who);
  const changed = Object.entries(values).flatMap(([name, value]): [string, unknown][] => {
    const thing = /_?id$/.test(name) ? thingNamed(model, name) : undefined;
    const other = thing ? visible(thing).find((r) => r.values['id'] !== value)?.values['id'] : undefined;
    return other === undefined ? [] : [[name, other]];
  });
  return changed.length ? { ...values, ...Object.fromEntries(changed) } : null;
}

/** What the signed-in person's own row has for a value the phone keeps about them: `me.move_id` is the move of that row. */
export function ownValue(model: AppModel, user: string | null, key: string): unknown {
  const person = personThing(model) ?? '';
  const points = model.shared['me']?.fields[key]?.refers_to;
  const field = Object.entries(model.things[person]?.fields ?? {}).find(([name, f]) => name === key || (!!points && points !== person && f.refers_to === points))?.[0];
  const value = field ? demoSets(model).sets.typical.find((r) => r.thing === person && r.values['id'] === user)?.values[field] : undefined;
  return typeof value === 'string' && value !== '' ? value : undefined;
}

/** The row to touch in a list: one that belongs to what the page was opened for (the child's own task), else any. */
export function rowOfPage(model: AppModel, pick: Pick, thing: string, not: string | null, values: Record<string, unknown>): Row | undefined {
  const first = pick(thing, not);
  const wanted = Object.values(values).filter((v): v is string => typeof v === 'string' && v !== '');
  const record = model.things[thing];
  if (!wanted.length || !record) return first;
  const state = stateField(record);
  const fits = (r: Row) => !state || (!/^(deleted|removed|gone)$/.test(String(r.values[state])) && (!not || r.values[state] !== not));
  return demoSets(model).sets.typical.find((r) => r.thing === thing && fits(r) && wanted.every((v) => Object.values(r.values).includes(v))) ?? first;
}

export function stage(model: AppModel, s: ScreenModel, not = ''): Stage {
  // a call that can answer "already in one" wants a person who is in none
  const alone = Object.values(s.actions).some((a) => Object.keys(model.calls[a.call]?.errors ?? {}).some((code) => /^already_in_/.test(code)));
  const { id, pick } = demoPerson(model, s.who, not, alone);
  const values: Record<string, unknown> = {};
  for (const need of needsOfScreen(model, s.id)) {
    if (!need.required) continue;
    values[need.name] = demoIdFor(model, pick, need.name) ?? demoFieldFor(model, pick, need.name) ?? '';
  }
  const user = s.sign_in === 'not_needed' ? null : id || null;
  return { user, pick, values, ...(user && alone ? freed(model, user) : {}) };
}

/** Where every demo person is in a group already, the state takes this one out of it, back to the first state. */
function freed(model: AppModel, user: string): { rows?: NonNullable<Stage['rows']> } {
  const thing = personThing(model) ?? '';
  const record = model.things[thing];
  const row = demoSets(model).sets.typical.find((r) => r.thing === thing && r.values['id'] === user);
  const links = Object.entries(record?.fields ?? {}).filter(([name, f]) => f.type === 'reference' && !f.required && !f.many && row?.values[name]).map(([name]) => name);
  if (!record || !links.length) return {};
  const state = stateField(record);
  const start = record.states.find((x) => x.start)?.name;
  return { rows: { [thing]: [{ id: user, ...Object.fromEntries(links.map((name) => [name, null])), ...(state && start ? { [state]: start } : {}) }] } };
}
