/** The answer of one call as source text: every output from the row it points at, or from what can be counted. */
import type { AppModel, CallField, CallRecord } from '../../contracts/index.ts';
import { dot, key, last, pascal, q, wordsOf } from './text.ts';
import { isId, personThing, plainValue, refOf, scopeFor, stateField, type Scope } from './sense.ts';
import { wholeRow } from '../../generators/data/fields.ts';

export interface Around {
  model: AppModel;
  call: CallRecord;
  thing: string | null; // the main thing of the call
  row: string | null; // the variable that holds its row
  rows: string | null; // the variable that holds its rows, in a list call
  person: string | null;
  scope: Scope | null;
  group: string | null; // the thing a person belongs to (Move)
  groupField: string; // Parent.move
}

interface Node { name: string; field: CallField; children: Node[] }

/** The outputs as a tree. A child names its parent in `of`; its key may carry the parent in front. */
export function outputTree(call: CallRecord): Node[] {
  const keys = [...call.out_order, ...Object.keys(call.out).filter((k) => !call.out_order.includes(k)).sort()]
    .filter((k) => call.out[k] && !call.out[k].with_error);
  const parentOf = (k: string): string | null => {
    const of = call.out[k]!.of;
    if (!of) return null;
    // the key that is exactly `of` first: a row's field may end with the name of an answer beside it (`bookings.gym_class`)
    return keys.includes(of) && of !== k ? of : keys.find((other) => other !== k && last(other) === of) ?? null;
  };
  const below = (parent: string | null): Node[] => {
    const found = new Map<string, Node>();
    for (const k of keys) {
      if (parentOf(k) !== parent || found.has(last(k)) || k === parent) continue;
      found.set(last(k), { name: last(k), field: call.out[k]!, children: below(k) });
    }
    return [...found.values()];
  };
  return below(null);
}

/** `task` that points at Task.id is the whole task; every other reference is an ID (the same rule as the generators). */
export function isWhole(model: AppModel, node: { name: string; field: CallField }): string | null {
  const thing = wholeRow(node.field, node.name);
  return thing && Object.hasOwn(model.things, thing) ? thing : null;
}

/** A row of another thing, reached from here: the person, their group, or what a reference field points at. */
function reach(a: Around, thing: string, name: string, row: string | null, from: string | null): string | null {
  const fields = from ? Object.values(a.model.things[from]?.fields ?? {}).filter((f) => f.type === 'reference' && !f.many && f.refers_to === thing) : [];
  const via = fields.find((f) => name === f.name || name.startsWith(`${f.name}_`)) ?? (fields.length === 1 && thing !== a.person ? fields[0] : undefined);
  if (via && row) return `(${dot(row, via.name)} ? await tx.get(${q(thing)}, ${dot(row, via.name)}) : null)`;
  if (thing === a.group) return 'group';
  if (thing === a.person && !row) return 'mine';
  return null;
}

function counted(a: Around, name: string, rows: string | null): string | null {
  if (!/(^|_)(count|total|number_of)(_|$)/.test(name)) return null;
  const record = a.thing ? a.model.things[a.thing] : undefined;
  if (!rows || !record) return null;
  const state = stateField(record);
  const found = record.states.find((s) => wordsOf(s.name).every((w) => wordsOf(name).includes(w)));
  return state && found ? `${rows}.filter((one) => ${dot('one', state)} === ${q(found.name)}).length` : `${rows}.length`;
}

/** days_to_moving_day: the distance from today to a date the row or the group has. */
function distance(a: Around, name: string, row: string | null, from: string | null): string | null {
  const wanted = /^days_(?:to|until|till|before)_(.+)$/.exec(name)?.[1];
  if (!wanted) return null;
  const at = [[from, row], [a.group, 'group']].find(([thing]) => thing && a.model.things[thing]?.fields[wanted]?.type === 'date');
  return at?.[1] ? `(${dot(`${at[1]}?`, wanted)} ? daysBetween(now.slice(0, 10), ${dot(at[1], wanted)}) : null)` : null;
}

function plain(node: Node, name = node.name): string {
  if (/token|secret/.test(name)) return q(''); // the client ignores them; none are made (PLAN 2.7)
  return node.field.required || node.field.many ? plainValue(node.field.type, node.field.choices, node.field.many, q) : 'null';
}

const shapeOf = (type: CallField['type']): 'flag' | 'number' | 'text' => (type === 'yes_no' ? 'flag' : ['whole_number', 'number', 'money'].includes(type) ? 'number' : 'text');

interface Saved { text: string; workedOut: boolean }

/**
 * A saved value as the answer wants it, or null when it cannot stand there. A yes or no asked of something else is worked
 * out: whether it is this row or this person, else whether it is set.
 */
function saved(a: Around, node: Node, thing: string, name: string, at: string, row: string | null, from: string | null): Saved | null {
  const source = a.model.things[thing]?.fields[name];
  if (shapeOf(node.field.type) === shapeOf(source?.type ?? 'id')) return { text: at, workedOut: false };
  if (node.field.type !== 'yes_no') return null;
  const is = (text: string): Saved => ({ text, workedOut: true });
  if (source?.type === 'reference' && row && source.refers_to === from) return is(`${at} === ${row}.id`);
  if (source?.type === 'reference' && source.refers_to === a.person) return is(`${at} === mine?.id`);
  return is(/(^|_)(first|no|never)(_|$)/.test(node.name) ? `!${at}` : `Boolean(${at})`);
}

export function valueOf(a: Around, node: Node, row: string | null, from: string | null, rows: string | null): string {
  const { field, name, children } = node;
  const or = field.required ? plain(node) : 'null';
  const fall = (text: string): string => `${text} ?? ${or}`;
  const use = (value: Saved | null): string => (!value ? or : value.workedOut ? value.text : fall(value.text));
  if (field.many) return listOf(a, node, row, from);
  const whole = isWhole(a.model, node);
  if (whole && whole === from && row) {
    const extra = children.filter((child) => !a.model.things[whole]!.fields[child.name] && child.name !== 'id');
    return extra.length ? `{ ...${row}, ...${objectOf(a, extra, row, from, rows)} }` : row;
  }
  if (children.length) {
    const target = refOf(a.model, field.ref)?.thing ?? from;
    if (!target) return field.required ? objectOf(a, children, null, null, null) : 'null';
    const at = target === from ? row : reach(a, target, name, row, from);
    if (!at) return field.required ? objectOf(a, children, null, target, null) : 'null';
    if (/^\w+$/.test(at)) return field.required ? objectOf(a, children, at, target, null) : `${at} ? ${objectOf(a, children, at, target, null)} : null`;
    return `await (async (one) => (one ? ${objectOf(a, children, 'one', target, null)} : null))(${at})`;
  }
  const ref = refOf(a.model, field.ref);
  if (whole) return fall(reach(a, whole, name, null, null) ?? 'null');
  if (ref && ref.thing === from && row) {
    if (ref.field === 'id' && !isId(field.type)) return or;
    return use(saved(a, node, ref.thing, ref.field, dot(row, ref.field), row, from));
  }
  if (ref) {
    const at = reach(a, ref.thing, name, row, from) ?? (ref.thing === a.person ? 'mine' : null);
    if (at) return use(saved(a, node, ref.thing, ref.field, dot(`${at}?`, ref.field), row, from));
  }
  const own = from ? a.model.things[from]?.fields[name] : undefined;
  if (own && row && own.type === field.type) return fall(dot(row, name));
  // `lent_to_name` beside a field `lent_to`: the name of the person it points at
  const via = from && row ? Object.values(a.model.things[from]?.fields ?? {}).find((f) => f.type === 'reference' && !f.many && name.startsWith(`${f.name}_`)) : undefined;
  const pointed = via && a.model.things[via.refers_to]?.fields[name.slice(via.name.length + 1)];
  if (via && row && pointed && shapeOf(pointed.type) === shapeOf(field.type)) {
    return fall(dot(`(${dot(row, via.name)} ? await tx.get(${q(via.refers_to)}, ${dot(row, via.name)}) : null)?`, name.slice(via.name.length + 1)));
  }
  const record = from ? a.model.things[from] : undefined;
  const state = record && stateField(record);
  if (field.type === 'yes_no' && row && record && state) {
    const found = record.states.find((s) => wordsOf(s.name).every((w) => wordsOf(name).includes(w)));
    if (found) return `${dot(row, state)} === ${q(found.name)}`;
  }
  return counted(a, name, rows) ?? lineTotal(a, node, row, from) ?? ofTheList(a, node, row) ?? distance(a, name, row, from) ?? linked(a, node, row, from) ?? plain(node);
}

/** `quantity` times `price`: the price of the row itself, else of the one thing it points at that has one. */
function lineTotal(a: Around, node: Node, row: string | null, from: string | null): string | null {
  return row && from && node.field.type === 'money' && /(^|_)total$/.test(node.name) ? priceOf(a, row, from) : null;
}
function priceOf(a: Around, row: string, from: string): string | null {
  const fields = a.model.things[from]?.fields ?? {};
  if (fields['quantity']?.type !== 'whole_number') return null;
  if (fields['price']?.type === 'money') return `(${row}.quantity ?? 0) * (${row}.price ?? 0)`;
  const vias = Object.values(fields).filter((f) => f.type === 'reference' && !f.many && a.model.things[f.refers_to]?.fields['price']?.type === 'money');
  return vias.length === 1 ? `(${row}.quantity ?? 0) * ((${dot(row, vias[0]!.name)} ? await tx.get(${q(vias[0]!.refers_to)}, ${dot(row, vias[0]!.name)}) : null)?.price ?? 0)` : null;
}

/** `count` and `total` beside the one list of an answer are about its rows: how many pieces, and what they cost together. */
function ofTheList(a: Around, node: Node, row: string | null): string | null {
  const lists = outputTree(a.call).filter((n) => n.field.many && n.children.length);
  if (row || lists.length !== 1 || node.field.of) return null;
  const list = lists[0]!;
  const thing = refOf(a.model, list.field.ref)?.thing ?? list.children.map((child) => refOf(a.model, child.field.ref)?.thing).find(Boolean);
  if (!thing) return null;
  const rows = `(await tx.list(${q(thing)}, ${whereOf(a, thing, null, null)})).rows`;
  if (node.field.type === 'whole_number' && /^(count|total|number_of_\w+)$/.test(node.name)) {
    return a.model.things[thing]!.fields['quantity']?.type === 'whole_number' ? `${rows}.reduce((sum, one) => sum + (one.quantity ?? 0), 0)` : `${rows}.length`;
  }
  const price = node.field.type === 'money' && /^total$/.test(node.name) ? priceOf(a, 'one', thing) : null;
  return price ? `(await Promise.all(${rows}.map(async (one) => ${price}))).reduce((sum, one) => sum + one, 0)` : null;
}

/** `name`, `starts_at` of the class a booking is for: the row points at one thing that has a field of that name. */
function linked(a: Around, node: Node, row: string | null, from: string | null): string | null {
  if (!from || !row) return null;
  const vias = Object.values(a.model.things[from]?.fields ?? {})
    .filter((f) => f.type === 'reference' && !f.many && f.refers_to !== a.person && a.model.things[f.refers_to]?.fields[node.name]?.type === node.field.type);
  const via = vias.length === 1 ? vias[0]! : null;
  if (!via) return null;
  const there = `(${dot(row, via.name)} ? await tx.get(${q(via.refers_to)}, ${dot(row, via.name)}) : null)?`;
  return `${dot(there, node.name)} ?? ${node.field.required ? plain(node) : 'null'}`;
}

function listOf(a: Around, node: Node, row: string | null, from: string | null): string {
  const { field, children } = node;
  const target = refOf(a.model, field.ref);
  const own = from && row ? a.model.things[from]?.fields[target?.thing === from && target.field !== 'id' ? target.field : node.name] : undefined;
  if (own?.many && row && !children.length) return `${dot(row, own.name)} ?? []`;
  const first = children.map((child) => refOf(a.model, child.field.ref)?.thing).find(Boolean);
  const thing = target?.thing ?? first ?? null;
  if (!thing) return '[]';
  const each = children.length ? objectOf(a, children, 'one', thing, null) : target?.field === 'id' ? 'one.id' : target ? dot('one', target.field) : 'one.id';
  const source = thing === a.thing && a.rows ? a.rows : `(await tx.list(${q(thing)}, ${whereOf(a, thing, row, from)})).rows`;
  return each.includes('await ') ? `await Promise.all(${source}.map(async (one) => (${each})))` : `${source}.map((one) => (${each}))`;
}

/** Which rows of a thing one may see here: those of the row in hand, else those of the person or their group. */
export function whereOf(a: Around, thing: string, row: string | null, from: string | null): string {
  const record = a.model.things[thing]!;
  const parts: string[] = [];
  const link = from && row ? Object.values(record.fields).find((f) => f.type === 'reference' && !f.many && f.refers_to === from) : undefined;
  const scope = scopeFor(a.model, thing, a.call.who);
  if (link && row) parts.push(`${key(link.name)}: ${row}.id`);
  else if (scope) parts.push(`${key(scope.field)}: ${scope.mine ? `${dot('mine?', scope.mine)} ?? ''` : "mine?.id ?? ''"}`);
  const state = stateField(record);
  const gone = record.states.filter((s) => /^(deleted|removed|gone|archived)$/.test(s.name));
  if (state && gone[0]) parts.push(`${key(state)}: { not: ${q(gone[0].name)} }`);
  return parts.length ? `{ where: { ${parts.join(', ')} } }` : '{}';
}

export function objectOf(a: Around, nodes: Node[], row: string | null, from: string | null, rows: string | null): string {
  if (!nodes.length) return '{}';
  return `{ ${nodes.map((node) => `${key(node.name)}: ${valueOf(a, node, row, from, rows)}`).join(', ')} }`;
}

/** The whole answer, one output on a line. */
export function answerOf(a: Around): string {
  const nodes = outputTree(a.call);
  if (!nodes.length) return '{}';
  return `{\n${nodes.map((node) => `    ${key(node.name)}: ${valueOf(a, node, a.row, a.thing, a.rows)},`).join('\n')}\n  }`;
}

/** The person's group: Parent.move -> Move. */
export function groupOf(model: AppModel): { thing: string; field: string } | null {
  const person = personThing(model);
  if (!person) return null;
  const f = Object.values(model.things[person]!.fields).find((one) => one.type === 'reference' && !one.many && one.refers_to && one.refers_to !== person
    && Object.values(model.things).some((t) => t !== model.things[person] && Object.values(t.fields).some((x) => x.refers_to === one.refers_to && x.required)));
  return f ? { thing: f.refers_to, field: f.name } : null;
}

export const typeNameOf = (call: string): string => `${pascal(call)}Answer`;
