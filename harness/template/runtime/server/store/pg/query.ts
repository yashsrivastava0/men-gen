/** Builds the read queries: conditions, order with missing values last, and cursors without offsets (design 3.6, rows 1 and 2). */
import { sql, type SQL } from 'drizzle-orm';
import type { TableSpec } from '../../../contract';
import { checkValues, foldOrder, foldSame, type OrderPart } from '../checks';
import { StoreError, type Test } from '../contract';
import { foldName, linkName, pgName } from './names';
import { castOf, fieldOf, isJson, isLink, isText, toDb } from './values';

const col = (name: string): SQL => sql`t.${sql.identifier(pgName(name))}`;
const keyCol = (name: string): SQL => sql`t.${sql.identifier(foldName(name))}`;
const linkOf = (spec: TableSpec, name: string): SQL => sql`${sql.identifier(linkName(spec.thing, name))}`;

/** Every field of a row, in the contract's text and numbers, whatever driver reads it. */
export function selectList(spec: TableSpec): SQL {
  const parts = [sql`t."id" AS "id"`, sql`t."_extra"::text AS "_extra"`];
  for (const name of Object.keys(spec.fields)) {
    if (name === 'id') continue;
    const field = fieldOf(spec, name);
    const as = sql.identifier(pgName(name));
    if (isLink(field)) parts.push(sql`to_json(ARRAY(SELECT l."to" FROM ${linkOf(spec, name)} l WHERE l."from" = t."id" ORDER BY l."place"))::text AS ${as}`);
    else if (field.type === 'moment' && !field.many) parts.push(sql`to_char(${col(name)} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS ${as}`);
    else if (field.type === 'date' && !field.many) parts.push(sql`to_char(${col(name)}, 'YYYY-MM-DD') AS ${as}`);
    else if (castOf(field) === 'text' || castOf(field) === 'boolean') parts.push(sql`${col(name)} AS ${as}`);
    else parts.push(sql`${col(name)}::text AS ${as}`);
  }
  return sql.join(parts, sql`, `);
}

const isTest = (v: unknown): v is Test<unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const SIGNS = { gt: '>', gte: '>=', lt: '<', lte: '<=' } as const;

export function whereSql(spec: TableSpec, where: Record<string, unknown> = {}): SQL {
  const parts: SQL[] = [];
  for (const [name, want] of Object.entries(where)) {
    const field = fieldOf(spec, name);
    if (want === undefined) throw new StoreError('wrong_type', `the filter on ${spec.thing}.${name} has no value. Use null for "has none"`, spec.thing, [name]);
    /** the value in its one stored form; an unknown choice finds nothing, it is no error */
    const param = (value: unknown): SQL => {
      const good = checkValues({ ...spec, states: [], fields: { [name]: { ...field, choices: [], required: false } } }, { [name]: value })[name];
      return sql`${toDb(field, good)}::${sql.raw(castOf(field))}`;
    };
    if (isLink(field)) {
      const has = isTest(want) ? want.has : undefined;
      if (has !== undefined) parts.push(sql`EXISTS (SELECT 1 FROM ${linkOf(spec, name)} l WHERE l."from" = t."id" AND l."to" = ${String(has)})`);
      else if (Array.isArray(want)) parts.push(sql`ARRAY(SELECT l."to" FROM ${linkOf(spec, name)} l WHERE l."from" = t."id" ORDER BY l."place")::text[] = ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(want)}::jsonb))`);
      else throw new StoreError('wrong_type', `the filter on the list ${spec.thing}.${name} is { has: id } or a whole list`, spec.thing, [name]);
      continue;
    }
    if (want === null) { parts.push(sql`${col(name)} IS NULL`); continue; }
    if (!isTest(want)) { parts.push(sql`${col(name)} = ${param(want)}`); continue; }
    if (want.in !== undefined) {
      const values = want.in.filter((v) => v !== null);
      const any = values.length ? sql`${col(name)} IN (${sql.join(values.map(param), sql`, `)})` : sql`false`;
      parts.push(values.length < want.in.length ? sql`(${any} OR ${col(name)} IS NULL)` : any);
    }
    if (want.not !== undefined) parts.push(want.not === null ? sql`${col(name)} IS NOT NULL` : sql`${col(name)} IS DISTINCT FROM ${param(want.not)}`);
    for (const how of ['gt', 'gte', 'lt', 'lte'] as const) {
      if (want[how] === undefined) continue;
      if (isJson(field)) throw new StoreError('wrong_type', `${spec.thing}.${name} has no order`, spec.thing, [name]);
      parts.push(isText(field) ? sql`${keyCol(name)} ${sql.raw(SIGNS[how])} ${foldOrder(String(want[how]))}` : sql`${col(name)} ${sql.raw(SIGNS[how])} ${param(want[how])}`);
    }
    if (want.has !== undefined) parts.push(sql`${col(name)} @> ${JSON.stringify([want.has])}::jsonb`);
    if (want.same !== undefined) parts.push(isText(field) ? sql`${keyCol(name)} = ${foldOrder(want.same)}` : sql`${col(name)} = ${want.same}`);
    if (want.contains !== undefined) parts.push(isText(field) ? sql`strpos(split_part(${keyCol(name)}, chr(1), 2), ${foldSame(want.contains)}) > 0` : sql`strpos(lower(${col(name)}), ${foldSame(want.contains)}) > 0`);
  }
  return parts.length ? sql.join(parts, sql` AND `) : sql`true`;
}

function sortable(spec: TableSpec, p: OrderPart): SQL {
  if (isJson(p.field)) throw new StoreError('wrong_type', `${spec.thing}.${p.name} has no order`, spec.thing, [p.name]);
  return isText(p.field) ? keyCol(p.name) : col(p.name);
}
export const orderSql = (spec: TableSpec, parts: OrderPart[]): SQL =>
  sql.join(parts.map((p) => sql`(${sortable(spec, p)} IS NULL), ${sortable(spec, p)} ${sql.raw(p.down ? 'DESC' : 'ASC')}`), sql`, `);

/** Only rows after the last row of the page before: the same on the first keys, beyond it on the next one. */
export function afterSql(spec: TableSpec, parts: OrderPart[], last: Record<string, unknown>): SQL {
  const value = (p: OrderPart): SQL => {
    const v = last[p.name] ?? null;
    return sql`${v !== null && isText(p.field) ? foldOrder(String(v)) : v}::${sql.raw(castOf(p.field))}`;
  };
  const same = (p: OrderPart): SQL => sql`${sortable(spec, p)} IS NOT DISTINCT FROM ${value(p)}`;
  const branches = parts.flatMap((p, i) => {
    if ((last[p.name] ?? null) === null) return []; // missing values come last: only ties can follow
    const at = sortable(spec, p);
    return [sql.join([...parts.slice(0, i).map(same), sql`(${at} ${sql.raw(p.down ? '<' : '>')} ${value(p)} OR ${at} IS NULL)`], sql` AND `)];
  });
  return branches.length ? sql`((${sql.join(branches, sql`) OR (`)}))` : sql`false`;
}
