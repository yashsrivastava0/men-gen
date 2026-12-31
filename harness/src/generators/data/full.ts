/**
 * The "full" set made very full (design 2.7, TC-10): a list holds as many rows as the book says it gets, and long names are
 * often among them. Every new row is a row of the book again, with its own ID, numbers and keys. No value is invented and
 * nothing is random, so the same book gives the same rows.
 */
import type { AppModel, FieldRecord, ThingRecord } from '../../contracts/index.ts';
import { compare, sortedEntries, sortedKeys } from '../shared/text.ts';
import type { Row } from './demo.ts';

const MOST = 100; // a phone list past this is no harder to lay out
const MANY = 10; // "one to three children" stays three
/** A count over a stretch of time is not the length of one list. */
const OVER_TIME = /\b(a|per|each|every) (year|month|week)\b|over the years/i;
const GONE = /^(deleted|removed|cancelled|taken_out|taken_back|withdrawn)$/;
const LONG_EVERY = 5;

/** How many rows of a thing a very full app holds: the largest number the book gives for it; 0: leave it as it is. */
function wanted(thing: ThingRecord): number {
  if (OVER_TIME.test(thing.how_many)) return 0;
  const top = Math.max(0, ...(thing.how_many.match(/\d+/g) ?? []).map(Number));
  return top >= MANY ? Math.min(top, MOST) : 0;
}

/** "exactly 1 owner, at most 5 helpers": rows with such a value are not repeated. */
const scarce = (field: FieldRecord, value: unknown) => typeof value === 'string' && new RegExp(`\\b(\\d+|one)\\s+${value.replace(/[^a-z0-9_]/gi, '')}s?\\b`, 'i').test(field.limits);

const usual = (thing: ThingRecord, row: Row) => !GONE.test(String(row.values.state ?? ''))
  && !Object.entries(thing.fields).some(([name, field]) => field.type === 'choice' && scarce(field, row.values[name]));

/** Rows that can stand in for each other: the same state and the same single choices. */
const kind = (thing: ThingRecord, row: Row) => JSON.stringify(sortedEntries(thing.fields)
  .filter(([, field]) => field.type === 'choice' && !field.many).map(([name]) => row.values[name]));

const isThing = (model: AppModel, field: FieldRecord) => Object.hasOwn(model.things, field.refers_to);

/** The field of `child` that points back at `parent`, when the parent's list and the child's one field say the same. */
function backField(model: AppModel, parent: string, child: string): string | undefined {
  const found = Object.entries(model.things[child]!.fields).filter(([, field]) => !field.many && field.refers_to === parent);
  return found.length === 1 ? found[0]![0] : undefined;
}

/** Fields that may not be the same in two rows. */
function ownFields(model: AppModel, thing: ThingRecord): string[] {
  const unique = new Set(thing.unique.flatMap((rule) => rule.fields));
  return sortedEntries(thing.fields).filter(([name, field]) => name !== 'id' && !field.many && !isThing(model, field)
    && (unique.has(name) || field.type === 'id' || field.book_type === 'phone_number' || field.book_type === 'email')).map(([name]) => name);
}

/** The next value like this one that nobody has: the number at its end counted on, and the length kept. */
function fresh(value: unknown, taken: Set<unknown>): unknown {
  let next: unknown = value;
  if (typeof value === 'number') for (let n = 1; ; n += 1) { if (!taken.has(n)) { next = n; break; } }
  else if (typeof value === 'string') {
    const day = /^(@(?:day|moment))([+-]\d+)(.*)$/.exec(value);
    const counted = /^(.*?)(\d+)$/.exec(value);
    const at = value.indexOf('@', 1);
    for (let n = 1; taken.has(next); n += 1) {
      if (day) next = `${day[1]}${Number(day[2]) + n < 0 ? '' : '+'}${Number(day[2]) + n}${day[3]}`;
      else if (counted) next = counted[1] + String(Number(counted[2]) + n).padStart(counted[2]!.length, '0');
      else if (at > 0) next = `${value.slice(0, at)}.${n}${value.slice(at)}`;
      else next = value.slice(0, Math.max(0, value.length - String(n).length)) + String(n);
    }
  }
  taken.add(next);
  return next;
}

/** Referenced things first, so that a new row can point at the new rows of another thing. */
function order(model: AppModel): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const visit = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    for (const [, field] of sortedEntries(model.things[name]!.fields)) if (!field.many && isThing(model, field)) visit(field.refers_to);
    out.push(name);
  };
  sortedKeys(model.things).forEach(visit);
  return out;
}

export function veryFull(model: AppModel, given: Row[]): Row[] {
  const rows = [...given];
  const of = (name: string) => rows.filter((row) => row.thing === name);
  const grown = new Set<string>();
  const taken = new Map<string, Set<unknown>>();
  const takenOf = (thing: string, field: string) => {
    const key = `${thing}.${field}`;
    if (!taken.has(key)) taken.set(key, new Set(of(thing).map((row) => row.values[field])));
    return taken.get(key)!;
  };
  /** A row again, with an ID and keys of its own. */
  const again = (source: Row): Row => {
    const values = structuredClone(source.values);
    values.id = fresh(values.id, takenOf(source.thing, 'id'));
    for (const name of ownFields(model, model.things[source.thing]!)) if (values[name] !== null) values[name] = fresh(values[name], takenOf(source.thing, name));
    return { thing: source.thing, values };
  };

  for (const name of order(model)) {
    const thing = model.things[name]!;
    const before = of(name);
    const count = wanted(thing) - before.length;
    if (count <= 0 || !before.length || !Object.hasOwn(thing.fields, 'id')) continue;
    const sources = before.filter((row) => usual(thing, row));
    if (!sources.length) continue;
    const texts = sortedEntries(thing.fields).filter(([field, spec]) => (spec.type === 'text' || spec.type === 'long_text') && !spec.many && !ownFields(model, thing).includes(field))
      .map(([field]) => [field, [...new Set(before.flatMap((row) => (typeof row.values[field] === 'string' && row.values[field] !== '' ? [row.values[field]] : [])))] as string[]] as const);
    const longest = texts.map(([field, all]) => [field, [...all].sort((a, b) => b.length - a.length || compare(a, b))[0]] as const);
    /** For each reference: a row it points at in an ordinary way; where every row points at a special one, it stays. */
    const models = new Map(Object.entries(thing.fields).filter(([, spec]) => !spec.many && isThing(model, spec)).map(([field, spec]) => [field,
      sources.map((row) => of(spec.refers_to).find((other) => other.values.id === row.values[field]))
        .find((other) => other !== undefined && usual(model.things[spec.refers_to]!, other))] as const));

    for (let k = 1; k <= count; k += 1) {
      const source = sources[(k - 1) % sources.length]!;
      const row = again(source);
      // with hardly a row to repeat, the names of the others take turns: a hundred people are not all called Anna
      if (sources.length < 3) for (const [field, all] of texts) if (/(^|_)(name|title)$/.test(field) && row.values[field] !== null && all.length) row.values[field] = all[k % all.length];
      if (k % LONG_EVERY === 0) for (const [field, value] of longest) if (row.values[field] !== null && value !== undefined) row.values[field] = value;

      for (const [field, spec] of sortedEntries(thing.fields)) {
        const target = spec.refers_to;
        if (field === 'id' || !isThing(model, spec)) continue;
        if (spec.many) {
          // the row's own parts (an order's lines) are made again with it
          const back = backField(model, name, target);
          if (!back) continue;
          row.values[field] = (row.values[field] as unknown[]).map((id) => {
            const part = of(target).find((other) => other.values.id === id);
            if (!part) return id;
            const made = again(part);
            made.values[back] = row.values.id;
            rows.push(made);
            return made.values.id;
          });
          continue;
        }
        if (!grown.has(target) || row.values[field] === null) continue;
        const its = model.things[target]!;
        const own = of(target).find((other) => other.values.id === source.values[field]);
        const like = own && usual(its, own) ? own : models.get(field);
        if (!like) continue;
        const stand = of(target).filter((other) => usual(its, other) && kind(its, other) === kind(its, like));
        const chosen = stand[(stand.indexOf(like) + k) % stand.length]!;
        row.values[field] = chosen.values.id;
        // what the chosen row says of others holds here too: a notice is for the customer of its order
        for (const [other, same] of Object.entries(thing.fields)) {
          if (other !== field && !same.many && isThing(model, same) && its.fields[other]?.refers_to === same.refers_to && chosen.values[other] !== null) row.values[other] = chosen.values[other];
        }
        const copied = `${field}_name`;
        if (typeof row.values[copied] === 'string' && typeof chosen.values.name === 'string') row.values[copied] = chosen.values.name;
      }
      rows.push(row);
    }
    grown.add(name);
  }
  return rows;
}
