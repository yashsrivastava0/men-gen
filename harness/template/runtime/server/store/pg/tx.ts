/** One transaction as a handler sees it: read, lock, add, change, remove (design 3.6). The rules are the ones of ../checks. */
import { sql, type SQL } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import type { TableSpec } from '../../../contract';
import { checkValues, foldOrder, makeCursor, newRow, orderOf, readCursor, removeWithRules, specOf } from '../checks';
import { StoreError, type Change, type ListOptions, type Read, type Row, type Tx } from '../contract';
import { foldName, linkName, pgName } from './names';
import { afterSql, orderSql, selectList, whereSql } from './query';
import { castOf, fieldOf, fromDb, isLink, isText, toDb } from './values';

export type Db = PgDatabase<PgQueryResultHKT>;
type Tables = Record<string, TableSpec>;

export async function rowsOf(db: Db, query: SQL): Promise<Record<string, unknown>[]> {
  return ((await db.execute(query)) as unknown as { rows: Record<string, unknown>[] }).rows;
}
const from = (spec: TableSpec): SQL => sql`${sql.identifier(pgName(spec.thing))} t`;
function toRow(spec: TableSpec, raw: Record<string, unknown>): Row {
  const row: Row = { id: String(raw['id']) };
  for (const name of Object.keys(spec.fields)) if (name !== 'id') row[name] = fromDb(fieldOf(spec, name), raw[pgName(name)]);
  return row;
}
const readOne = async (db: Db, spec: TableSpec, id: string | null | undefined, lock = false): Promise<Row | null> => {
  if (!id) return null;
  const [raw] = await rowsOf(db, sql`SELECT ${selectList(spec)} FROM ${from(spec)} WHERE t."id" = ${id}${lock ? sql` FOR UPDATE` : sql``}`);
  return raw ? toRow(spec, raw) : null;
};

export function reader(db: Db, tables: Tables): Read {
  const read: Read = {
    get: async (thing, id) => readOne(db, specOf(tables, thing), id),
    find: async (thing, where) => (await read.list(thing, { where, limit: 1 })).rows[0] ?? null,
    async list(thing, o: ListOptions<Row> = {}) {
      const spec = specOf(tables, thing), parts = orderOf(spec, o.order), last = readCursor(thing, o);
      const after = last ? sql` AND ${afterSql(spec, parts, last)}` : sql``;
      const found = await rowsOf(db, sql`SELECT ${selectList(spec)} FROM ${from(spec)} WHERE ${whereSql(spec, o.where)}${after} ORDER BY ${orderSql(spec, parts)}${o.limit ? sql` LIMIT ${o.limit + 1}::int` : sql``}`);
      const rows = found.slice(0, o.limit || found.length).map((raw) => toRow(spec, raw));
      const end = rows.at(-1);
      return { rows, next: end && rows.length < found.length ? makeCursor(thing, o, parts, end) : null };
    },
    async count(thing, where) {
      const spec = specOf(tables, thing);
      return Number((await rowsOf(db, sql`SELECT count(*)::text AS n FROM ${from(spec)} WHERE ${whereSql(spec, where)}`))[0]?.['n'] ?? 0);
    },
    async max(thing, field, where) {
      return ((await read.list(thing, { where, order: [`-${field}`], limit: 1 })).rows[0]?.[field] ?? null) as never;
    },
  };
  return read;
}

function columnsOf(spec: TableSpec, values: Record<string, unknown>): { name: string; value: SQL }[] {
  return Object.entries(values).flatMap(([name, value]) => {
    const field = fieldOf(spec, name);
    if (isLink(field)) return [];
    const own = { name: pgName(name), value: sql`${toDb(field, value)}::${sql.raw(castOf(field))}` };
    return isText(field) ? [own, { name: foldName(name), value: sql`${value === null ? null : foldOrder(value as string)}::text` }] : [own];
  });
}
async function writeLinks(db: Db, spec: TableSpec, id: string, values: Record<string, unknown>): Promise<void> {
  for (const [name, value] of Object.entries(values)) {
    if (!isLink(fieldOf(spec, name))) continue;
    const table = sql.identifier(linkName(spec.thing, name));
    await db.execute(sql`DELETE FROM ${table} WHERE "from" = ${id}`);
    const targets = value as string[];
    if (targets.length) await db.execute(sql`INSERT INTO ${table} ("from", "place", "to") VALUES ${sql.join(targets.map((to, i) => sql`(${id}, ${i}::int, ${to})`), sql`, `)}`);
  }
}
/** A whole row as it is, with what a newer version stored beside it. */
export async function insert(db: Db, spec: TableSpec, row: Row, extra: Record<string, unknown> | null): Promise<void> {
  const columns = [...columnsOf(spec, row), { name: '_extra', value: sql`${extra ? JSON.stringify(extra) : null}::jsonb` }];
  await db.execute(sql`INSERT INTO ${sql.identifier(pgName(spec.thing))} (${sql.join(columns.map((c) => sql.identifier(c.name)), sql`, `)}) VALUES (${sql.join(columns.map((c) => c.value), sql`, `)})`);
  await writeLinks(db, spec, row.id, row);
}

export function writer(db: Db, tables: Tables, translate: (error: unknown) => unknown, changed: (c: Change) => void): Tx {
  /** Each write runs in its own savepoint: a caught refusal leaves the transaction usable. */
  const guarded = async <T>(job: (inner: Db) => Promise<T>): Promise<T> => {
    try { return await db.transaction((inner) => job(inner as unknown as Db)); } catch (error) { throw translate(error); }
  };
  const tx: Tx = {
    ...reader(db, tables),
    lock: async (thing, id) => readOne(db, specOf(tables, thing), id, true),
    async add(thing, values) {
      const spec = specOf(tables, thing), row = newRow(spec, values);
      await guarded((inner) => insert(inner, spec, row, null));
      changed({ thing, id: row.id, before: null, after: structuredClone(row) });
      return row;
    },
    async change(thing, id, patch) {
      const spec = specOf(tables, thing);
      const before = await readOne(db, spec, id, true);
      if (!before) throw new StoreError('not_found', `there is no ${thing} ${id}`, thing, ['id']);
      const { id: given, ...good } = checkValues(spec, patch);
      if (given !== undefined && given !== id) throw new StoreError('wrong_type', `the ID of a ${thing} never changes`, thing, ['id']);
      const columns = columnsOf(spec, good);
      await guarded(async (inner) => {
        if (columns.length) await inner.execute(sql`UPDATE ${sql.identifier(pgName(thing))} SET ${sql.join(columns.map((c) => sql`${sql.identifier(c.name)} = ${c.value}`), sql`, `)} WHERE "id" = ${id}`);
        await writeLinks(inner, spec, id, good);
      });
      const row = { ...before, ...good } as Row;
      changed({ thing, id, before, after: structuredClone(row) });
      return row;
    },
    remove: (thing, id) => removeWithRules(tables, tx, thing, id, async () => {
      const spec = specOf(tables, thing), before = await readOne(db, spec, id, true);
      if (!before) return false;
      await guarded((inner) => inner.execute(sql`DELETE FROM ${sql.identifier(pgName(thing))} WHERE "id" = ${id}`));
      changed({ thing, id, before, after: null });
      return true;
    }),
  };
  return tx;
}
