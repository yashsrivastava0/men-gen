/** Moves the preview's data from the memory store's file into the database: one transaction, IDs kept, every row read back and compared (design 3.9). */
import { isDeepStrictEqual } from 'node:util';
import type { Dump, Row, Store, StoreOptions } from '../contract';

export interface MoveReport {
  ok: boolean;
  counts: Record<string, { before: number; after: number }>;
  different: { thing: string; id: string; field: string; before: unknown; after: unknown }[];
  say: string;
}
/**
 * Whether the saved file holds data of a newer version. Its number says so only until the first write after going back,
 * which writes this version's number over a file that still has the newer tables.
 */
export function isNewer(saved: { shape: number; tables: Dump }, shapeVersion: number, tables: StoreOptions['tables']): boolean {
  return saved.shape > shapeVersion || Object.keys(saved.tables).some((thing) => !thing.startsWith('_') && !Object.hasOwn(tables, thing));
}

/**
 * Saved data of a newer version (the app was taken back and the data kept): what this version has is moved. The newer
 * tables and values stay in the saved file, which is only read; older code never showed them.
 */
export function asThisVersion(saved: Dump, tables: StoreOptions['tables']): { rows: Dump; left: number } {
  const rows: Dump = {};
  let left = 0;
  for (const [thing, list] of Object.entries(saved)) {
    const spec = Object.hasOwn(tables, thing) ? tables[thing]! : null;
    if (thing.startsWith('_')) rows[thing] = list; // the server's own tables
    else if (!spec) left += list.length;
    else rows[thing] = list.map((row) => {
      const known = Object.entries(row).filter(([name]) => name === 'id' || Object.hasOwn(spec.fields, name));
      left += Object.entries(row).filter(([name, value]) => name !== 'id' && !Object.hasOwn(spec.fields, name) && value !== null).length;
      return Object.fromEntries(known) as Row;
    });
  }
  return { rows, left };
}

/** The old file is only read. A database that already has rows is left alone; one that differs afterwards is emptied again. */
export async function moveIntoPg(saved: Dump, store: Store): Promise<MoveReport> {
  const report: MoveReport = { ok: false, counts: {}, different: [], say: '' };
  const filled = Object.entries(await store.dump()).find(([, rows]) => rows.length);
  if (filled) return { ...report, say: `The database already has rows of ${filled[0]}. Nothing was moved.` };
  try { await store.reset(saved); } catch (error) {
    return { ...report, say: `The move stopped and nothing was kept: ${error instanceof Error ? error.message : String(error)}` };
  }
  const now = await store.dump();
  for (const thing of [...new Set([...Object.keys(saved), ...Object.keys(now)])].sort()) {
    const before = saved[thing] ?? [], after = new Map((now[thing] ?? []).map((r) => [r.id, r]));
    report.counts[thing] = { before: before.length, after: after.size };
    for (const row of before) {
      const is = after.get(row.id) ?? ({} as Row);
      for (const field of new Set([...Object.keys(row), ...Object.keys(is)])) {
        const was = row[field] ?? null, there = is[field] ?? null;
        const same = isDeepStrictEqual(was, there) || (was === null && Array.isArray(there) && !there.length); // a list is never null
        if (!same) report.different.push({ thing, id: row.id, field, before: was, after: there });
      }
    }
  }
  if (report.different.length || Object.values(report.counts).some((c) => c.before !== c.after)) {
    await store.reset({});
    return { ...report, say: 'Some rows were not the same after the move, so nothing was kept.' };
  }
  const total = Object.values(report.counts).reduce((sum, c) => sum + c.after, 0);
  return { ...report, ok: true, say: `${total} rows were moved and every one was read back the same.` };
}
