/** The answer of one call as source text: every output from the row it points at, or from what can be counted. */
import type { AppModel, CallField, CallRecord } from '../../contracts/index.ts';
import { dot, key, last, pascal, q, wordsOf } from './text.ts';
import { isId, personThing, plainValue, refOf, scopeOf, stateField, type Scope } from './sense.ts';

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
    return of ? keys.find((other) => other !== k && (other === of || last(other) === of)) ?? null : null;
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
  if (node.field.type !== 'reference' || !node.field.ref.endsWith('.id')) return null;
  const thing = refOf(model, node.field.ref)?.thing ?? '';
  return thing && wordsOf(thing).join('_') === node.name ? thing : null;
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

export function valueOf(a: Around, node: Node, row: string | null, from: string | null, rows: string | null): string {
  const { field, name, children } = node;
  const or = field.required ? plain(node) : 'null';
  const fall = (text: string): string => `${text} ?? ${or}`;
  if (field.many) return listOf(a, node, row, from);
  if (children.length) {
    const target = refOf(a.model, field.ref)?.thing ?? from;
    if (!target) return field.required ? objectOf(a, children, null, null, null) : 'null';
    const at = target === from ? row : reach(a, target, name, row, from);
    if (!at) return field.required ? objectOf(a, children, null, target, null) : 'null';
    if (/^\w+$/.test(at)) return field.required ? objectOf(a, children, at, target, null) : `${at} ? ${objectOf(a, children, at, target, null)} : null`;
    return `await (async (one) => (one ? ${objectOf(a, children, 'one', target, null)} : null))(${at})`;
  }
  const whole = isWhole(a.model, node);
  const ref = refOf(a.model, field.ref);
  if (whole) return whole === from && row ? row : fall(reach(a, whole, name, null, null) ?? 'null');
  if (ref && ref.thing === from && row) return ref.field === 'id' && !isId(field.type) ? or : fall(dot(row, ref.field));
  if (ref) {
    const at = reach(a, ref.thing, name, row, from) ?? (ref.thing === a.person ? 'mine' : null);
    if (at) return fall(dot(`${at}?`, ref.field));
  }
  const own = from ? a.model.things[from]?.fields[name] : undefined;
  if (own && row && own.type === field.type) return fall(dot(row, name));
  // `lent_to_name` beside a field `lent_to`: the name of the person it points at
  const via = from && row ? Object.values(a.model.things[from]?.fields ?? {}).find((f) => f.type === 'reference' && !f.many && name.startsWith(`${f.name}_`)) : undefined;
  if (via && row && a.model.things[via.refers_to]?.fields[name.slice(via.name.length + 1)]) {
    return fall(dot(`(${dot(row, via.name)} ? await tx.get(${q(via.refers_to)}, ${dot(row, via.name)}) : null)?`, name.slice(via.name.length + 1)));
  }
  const record = from ? a.model.things[from] : undefined;
  const state = record && stateField(record);
  if (field.type === 'yes_no' && row && record && state) {
    const found = record.states.find((s) => wordsOf(s.name).every((w) => wordsOf(name).includes(w)));
    if (found) return `${dot(row, state)} === ${q(found.name)}`;
  }
  return counted(a, name, rows) ?? distance(a, name, row, from) ?? plain(node);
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
  const scope = scopeOf(a.model, thing);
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
