/** What a practice worker can tell from the model alone: who is signed in, whose rows are whose, what a call does. */
import type { AppModel, CallField, CallRecord, FieldRecord, FieldType, ThingRecord } from '../../contracts/index.ts';
import { personThing } from '../../core/index.ts';
import { demoSets } from './once.ts';
import { last, sorted, wordsOf } from './text.ts';

export { personThing };

const has = <T>(record: Record<string, T>, name: string): T | undefined => (Object.hasOwn(record, name) ? record[name] : undefined);

/** 'Task.doer' -> { thing: 'Task', field: 'doer' }, only when both exist. */
export function refOf(model: AppModel, ref: string): { thing: string; field: string } | null {
  const [thing = '', field = 'id'] = ref.split('.');
  const record = has(model.things, thing);
  return record && (field === 'id' || has(record.fields, field)) ? { thing, field } : null;
}

export interface Scope {
  field: string; // the field of the row that says whose it is
  mine: string; // the field of the person with the same value; '' when it is the person's own ID
  thing: string; // Move
}

/** Whose rows one may see: rows that belong to the person, or to the group (move, club …) the person is in. */
export function scopeOf(model: AppModel, thing: string): Scope | null {
  const person = personThing(model);
  const record = has(model.things, thing);
  if (!person || !record || thing === person) return null;
  for (const name of record.field_order) {
    const f = record.fields[name];
    if (f?.type === 'reference' && !f.many && f.refers_to === person && isOwnerName(name, person)) return { field: name, mine: '', thing: person };
  }
  const groups = Object.values(model.things[person]!.fields).filter((f) => f.type === 'reference' && !f.many && f.refers_to && f.refers_to !== person);
  for (const group of groups) {
    if (group.refers_to === thing) return { field: 'id', mine: group.name, thing };
    const own = Object.values(record.fields).find((f) => f.type === 'reference' && !f.many && f.refers_to === group.refers_to && f.required);
    if (own) return { field: own.name, mine: group.name, thing: group.refers_to };
  }
  return null;
}

/**
 * Whose rows a caller with one of these roles may see. Somebody who owns no such row by role is there for those of
 * everybody: the staff of a shop see the orders of its customers. The demo rows tell who owns what.
 */
export function scopeFor(model: AppModel, thing: string, who: string[]): Scope | null {
  const scope = scopeOf(model, thing);
  if (!scope || scope.mine) return scope;
  const roles = who.flatMap((r) => (model.roles[r] ? [model.roles[r].name.toLowerCase()] : []));
  const rows = demoSets(model).sets.typical;
  const owners = new Set(rows.filter((r) => r.thing === thing).map((r) => r.values[scope.field]));
  const people = rows.filter((r) => r.thing === scope.thing);
  const told = (r: { values: Record<string, unknown> }, names: string[]): boolean => Object.values(r.values).some((v) => typeof v === 'string' && names.includes(v.toLowerCase()));
  const every = Object.values(model.roles).map((r) => r.name.toLowerCase());
  const mine = people.filter((r) => owners.has(r.values['id']));
  return roles.length && mine.length && people.some((r) => told(r, roles)) && mine.every((r) => told(r, every) && !told(r, roles)) ? null : scope;
}

const isOwnerName = (field: string, person: string): boolean => ['owner', 'user', 'account', person.toLowerCase()].includes(field.replace(/_id$/, ''));

export const isId = (type: FieldType): boolean => type === 'id' || type === 'reference';
export const pathNames = (path: string): string[] => [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]!);

export interface CallSense {
  kind: 'list' | 'get' | 'add' | 'change' | 'remove' | 'answer';
  thing: string | null;
  idInput: string | null; // the input that names the row
}

/** What a call does to which thing, by its method and by what its fields point at. */
export function senseOf(model: AppModel, call: CallRecord): CallSense {
  const inputs = Object.entries(call.in).filter(([, f]) => !f.of);
  const idOf = (name: string): string | null => {
    const ref = refOf(model, call.in[name]?.ref ?? '');
    return ref?.field === 'id' ? ref.thing : null;
  };
  const inPath = pathNames(call.path).find((name) => idOf(name));
  const outs = Object.entries(call.out).filter(([, f]) => !f.of && !f.with_error);
  const list = outs.find(([, f]) => f.many && refOf(model, f.ref));
  const whole = outs.find(([, f]) => !f.many && f.type === 'reference' && refOf(model, f.ref)?.field === 'id');
  const nested = outs.find(([, f]) => f.type === 'record' && refOf(model, f.ref));
  const byOut = refOf(model, (list ?? whole ?? nested ?? [])[1]?.ref ?? '')?.thing ?? null;
  const written = commonThing(model, inputs.map(([, f]) => f));
  const answers = commonThing(model, outs.map(([, f]) => f));
  const byPath = thingOfPath(model, call.path);

  if (call.method === 'GET') {
    if (list && !inPath) return { kind: 'list', thing: refOf(model, list[1].ref)!.thing, idInput: null };
    // "my profile": nothing is asked with it and its values point at nothing, but they are named like the person's own
    const me = personThing(model);
    const own = !inputs.length && call.sign_in && me && outs.filter(([name]) => has(model.things[me]!.fields, name)).length >= 2 ? me : null;
    const thing = (inPath ? idOf(inPath) : null) ?? byOut ?? answers ?? own;
    return { kind: thing ? 'get' : 'answer', thing, idInput: inPath ?? null };
  }
  if (!call.writes) return { kind: 'answer', thing: byOut ?? answers, idInput: inPath ?? null };
  if (call.method === 'DELETE') return { kind: 'remove', thing: (inPath ? idOf(inPath) : null) ?? byPath ?? personThing(model), idInput: inPath ?? null };
  // `/classes/{class_id}/bookings` answering the ID of a thing no value points at makes one of those, it changes no class
  const made = outs.map(([, f]) => (f.many ? null : refOf(model, f.ref))).find((ref) => ref?.field === 'id' && !inputs.some(([name]) => idOf(name) === ref.thing));
  if (call.method === 'POST' && inPath && made && !call.path.endsWith('}') && call.path.split('/').at(-1)!.endsWith('s')) return { kind: 'add', thing: made.thing, idInput: null };
  if (inPath) return { kind: 'change', thing: idOf(inPath), idInput: inPath };
  // an address may name its row by a key the row keeps: `/invitation-links/{link_key}/join` answers that invitation
  const keyed = pathNames(call.path).find((name) => (refOf(model, call.in[name]?.ref ?? '')?.field ?? 'id') !== 'id');
  if (keyed) return { kind: 'change', thing: refOf(model, call.in[keyed]!.ref)!.thing, idInput: keyed };
  const thing = byOut ?? written ?? answers ?? byPath;
  const id = inputs.find(([name]) => idOf(name) === thing && thing !== null)?.[0] ?? null;
  if (call.method === 'POST' && !id) return { kind: thing ? 'add' : 'answer', thing, idInput: null };
  return { kind: thing ? 'change' : 'answer', thing, idInput: id };
}

/** The thing most plain fields point at; the order of names breaks a tie. */
function commonThing(model: AppModel, fields: CallField[]): string | null {
  const points = new Map<string, number>();
  for (const f of fields) {
    const ref = refOf(model, f.ref);
    if (ref && ref.field !== 'id') points.set(ref.thing, (points.get(ref.thing) ?? 0) + 1);
  }
  return [...points].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? null;
}

function thingOfPath(model: AppModel, path: string): string | null {
  const first = path.split('/').filter((part) => part && !part.startsWith('{')).at(-1) ?? '';
  const plain = wordsOf(first).join('').replace(/ies$/, 'y').replace(/(x|s|ch)es$/, '$1').replace(/s$/, '');
  return Object.keys(model.things).sort().find((name) => name.toLowerCase() === plain) ?? null;
}

/** The moves of a thing that a call makes: a move names the button that starts it, a button names its call. */
export function movesOf(model: AppModel, thing: ThingRecord, name: string): ThingRecord['moves'] {
  const buttons = new Set(Object.values(model.screens).flatMap((s) => Object.entries(s.actions).filter(([, a]) => a.call === name)
    .flatMap(([id]) => [id, `${s.id}.${id}`])));
  return thing.moves.filter((move) => move.from && buttons.has(move.by));
}

/** The state a call brings a row to: 'markTaskDone' and '/tasks/{id}/done' -> done; '/still-packed' -> packed. */
export function targetState(thing: ThingRecord, name: string, call: CallRecord): string | null {
  const end = call.path.split('/').filter((p) => p && !p.startsWith('{')).at(-1) ?? '';
  const isAction = pathNames(call.path).length > 0 && !call.path.endsWith('}');
  const words = new Set([...(isAction ? wordsOf(end) : []), ...wordsOf(name)]);
  const fits = thing.states.filter((state) => wordsOf(state.name).every((w) => words.has(w)));
  return fits.sort((a, b) => wordsOf(b.name).length - wordsOf(a.name).length)[0]?.name ?? null;
}

export const stateField = (thing: ThingRecord): string | null =>
  has(thing.fields, 'state') ? 'state' : has(thing.fields, 'status') ? 'status' : null;

/** A value of the right type when the model gives none, as source text. Never made up: empty, zero, no, or today. */
export function plainValue(type: FieldType, choices: string[], many: boolean, quote: (t: string) => string): string {
  if (many) return '[]';
  switch (type) {
    case 'whole_number': case 'number': case 'money': return '0';
    case 'yes_no': return 'false';
    case 'date': return 'now.slice(0, 10)';
    case 'moment': return 'now';
    case 'time': return 'now.slice(11, 16)'; // never a written time: HR-18 reads that as a demo value
    case 'choice': return quote(choices[0] ?? '');
    case 'record': case 'place': return '{}';
    default: return quote('');
  }
}

export const byName = (thing: ThingRecord): FieldRecord[] => [...thing.field_order, ...Object.keys(thing.fields).filter((f) => !thing.field_order.includes(f)).sort()]
  .flatMap((name) => (thing.fields[name] ? [thing.fields[name]] : []));
