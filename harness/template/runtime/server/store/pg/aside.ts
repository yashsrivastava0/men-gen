/**
 * A list of pointers the app no longer has keeps its rows in a table the store does not know, and that table still points
 * at its thing. When all rows are replaced it is set aside, emptied with the rest, and filled again for the rows that stay.
 */
import { sql, type SQL } from 'drizzle-orm';
import { rowsOf, type Db } from './tx';

export async function setAside(db: Db, names: string[]): Promise<{ tables: SQL[]; putBack(): Promise<void> }> {
  const list = sql.join(names.map((n) => sql`${n}`), sql`, `);
  const found = await rowsOf(db, sql`SELECT r.relname AS "name", t.relname AS "parent" FROM pg_constraint c
    JOIN pg_class r ON r.oid = c.conrelid JOIN pg_class t ON t.oid = c.confrelid
    WHERE c.contype = 'f' AND r.relnamespace = current_schema()::regnamespace AND t.relname IN (${list}) AND r.relname NOT IN (${list})`);
  const kept = found.map((row, i) => ({ table: sql.identifier(String(row['name'])), parent: sql.identifier(String(row['parent'])), copy: sql.identifier(`_aside_${i}`) }));
  for (const k of kept) await db.execute(sql`CREATE TEMP TABLE ${k.copy} ON COMMIT DROP AS SELECT * FROM ${k.table}`);
  return {
    tables: kept.map((k) => sql`${k.table}`),
    async putBack() {
      for (const k of kept) await db.execute(sql`INSERT INTO ${k.table} SELECT a.* FROM ${k.copy} a WHERE EXISTS (SELECT 1 FROM ${k.parent} p WHERE p."id" = a."from")`);
    },
  };
}
