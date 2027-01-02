/** Demo data and starting states: relative dates become real ones, gaps get defaults, everything passes the store's checks. */
import { createHash } from 'node:crypto';
import type { DemoRow, DemoSetName, StartingState, TableSpec } from '../contract';
import { newId } from './ids';
import type { Dump, Row, Store } from './store/contract';
import { addDays } from './times';
import type { Generated } from './types';

/** `@day+3` and `@moment-1T18:40` are distances from story day; story day becomes the day of the app clock. */
export function realDates(value: unknown, today: string): unknown {
  if (Array.isArray(value)) return value.map((v) => realDates(v, today));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, realDates(v, today)]));
  const m = typeof value === 'string' ? /^@(day|moment)([+-]\d+)?(?:T(\d{2}:\d{2}(?::\d{2})?))?$/.exec(value) : null;
  if (!m) return value;
  const day = addDays(today, Number(m[2] ?? 0));
  return m[1] === 'day' ? day : `${day}T${(m[3] ?? '09:00').padEnd(8, ':00')}Z`;
}

/** Required fields a row leaves out are taken from a row of the same thing, else a plain default. */
function fill(spec: TableSpec, row: Record<string, unknown>, like: Row | undefined, today: string): Row {
  const out: Record<string, unknown> = { ...row };
  const alone = new Set(spec.unique.flatMap((u) => u.fields));
  for (const [name, field] of Object.entries(spec.fields)) {
    if (!field.required || field.many || (out[name] !== undefined && out[name] !== null) || name === 'id' || (name === 'state' && spec.startState)) continue;
    const t = field.type;
    if (like && !alone.has(name) && like[name] !== null && like[name] !== undefined) out[name] = like[name];
    else out[name] = t === 'choice' ? field.choices[0] : t === 'yes_no' ? false : t === 'whole_number' || t === 'number' || t === 'money' ? 0
      : t === 'date' ? today : t === 'moment' ? `${today}T09:00:00Z` : t === 'time' ? '09:00' : t === 'reference' ? undefined : t === 'place' || t === 'record' || t === 'other' ? {} : `${name}-${String(row.id)}`;
  }
  return out as Row;
}

export function contentOf(g: Generated, state: StartingState, now: string): Dump {
  const today = now.slice(0, 10), out: Dump = Object.fromEntries(Object.keys(g.tables).map((t) => [t, [] as Row[]]));
  const known = (thing: string) => { const spec = g.tables[thing]; if (!spec) throw new Error(`there is no thing "${thing}"`); return spec; };
  const put = (thing: string, values: Record<string, unknown>) => {
    const spec = known(thing), rows = out[thing]!, real = realDates(values, today) as Record<string, unknown>;
    const at = rows.findIndex((r) => r.id === real.id);
    if (at >= 0) rows[at] = { ...rows[at]!, ...real } as Row;
    else rows.push(fill(spec, { ...real, id: real.id ?? newId(thing.toLowerCase()) }, rows[0], today));
  };
  const base: DemoRow[] = [...(g.demoSets[state.base] ?? []), ...(state.of_book ? [] : g.extra?.[state.base] ?? [])];
  for (const row of base) put(row.thing, row.values);
  for (const [thing, rows] of Object.entries(state.rows ?? {})) for (const row of rows) put(thing, row);
  for (const [thing, ids] of Object.entries(state.remove ?? {})) { known(thing); out[thing] = out[thing]!.filter((r) => !ids.includes(r.id)); }
  return out;
}

/** Which demo data a store was filled from: the set's name and a print of its rows as written (dates not yet made real). */
export const demoMark = (g: Generated, set: DemoSetName): string =>
  `${set}:${createHash('sha256').update(JSON.stringify([g.demoSets[set] ?? [], g.extra?.[set] ?? []])).digest('hex').slice(0, 16)}`;

/** A full reset: rows, stored answers, jobs, messages. The data set gets a new ID, so phones drop what they kept. */
export async function loadState(g: Generated, store: Store, state: StartingState, now: string, offsetMs: number): Promise<string> {
  const content = contentOf(g, state, now), data = newId('data');
  const marks = Object.entries(content).flatMap(([thing, rows]) => rows.map((r) => ({ id: `${thing}/${r.id}`, thing, row: r.id, mark: 'demo' })));
  await store.reset({ ...content, _marks: marks, _meta: [{ id: 'meta', data, clock_offset_ms: Math.round(offsetMs), content: demoMark(g, state.base) }] });
  return data;
}
