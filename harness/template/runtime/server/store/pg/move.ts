/** Moves the preview's data from the memory store's file into the database: one transaction, IDs kept, every row read back and compared (design 3.9). */
import { isDeepStrictEqual } from 'node:util';
import { inChoices, unknownIn } from '../checks';
import type { Dump, Row, Store, StoreOptions } from '../contract';

export interface MoveReport {
  ok: boolean;
  counts: Record<string, { before: number; after: number }>;
  different: { thing: string; id: string; field: string; before: unknown; after: unknown }[];
  say: string;
}
/**
 * Whether the saved file holds what this version does not know: data of a newer version after going back, or rows of a
 * removed thing. The file's number says so only until the first write, which writes this version's number over it.
 */
export function isNewer(saved: { shape: number; tables: Dump }, shapeVersion: number, tables: StoreOptions['tables']): boolean {
  return saved.shape > shapeVersion || unknownIn(tables, saved.tables).length > 0;
}

export interface Left { rows: Record<string, number>; values: number; choices: number; filled: number }
/** What this version has is moved. The rest stays in the saved file, which is only read; this version never showed it. */
export function asThisVersion(saved: Dump, tables: StoreOptions['tables']): { rows: Dump; left: Left } {
  const rows: Dump = {};
  const left: Left = { rows: {}, values: 0, choices: 0, filled: 0 };
  for (const [thing, list] of Object.entries(saved)) {
    const spec = Object.hasOwn(tables, thing) ? tables[thing]! : null;
    if (thing.startsWith('_')) rows[thing] = list; // the server's own tables
    else if (!spec) { if (list.length) left.rows[thing] = list.length; }
    else rows[thing] = list.map((row) => {
      const known = Object.entries(row).filter(([name]) => name === 'id' || Object.hasOwn(spec.fields, name));
      left.values += Object.entries(row).filter(([name, value]) => name !== 'id' && !Object.hasOwn(spec.fields, name) && value !== null).length;
      const fit = inChoices(spec, Object.fromEntries(known));
      left.choices += fit.out.length;
      left.filled += fit.filled;
      return fit.row as Row;
    });
  }
  return { rows, left };
}

const some = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
const stay = (n: number): string => (n === 1 ? 'stays' : 'stay');
/** What stayed behind, in the person's words: rows, fields and choices are told apart. */
export function saidLeft({ rows, values, choices, filled }: Left): string {
  return [
    ...Object.entries(rows).map(([thing, n]) => `${some(n, 'row')} of ${thing} ${stay(n)} in the saved file: this version of the app has no ${thing}.`),
    ...(values ? [`${some(values, 'value')} in fields this version does not have ${stay(values)} in the saved file.`] : []),
    ...(choices ? [`${some(choices, 'choice')} this version does not have ${stay(choices)} in the saved file.`] : []),
    ...(filled ? [`${filled} of them had to have a value and got the start state.`] : []),
  ].join(' ');
}

/** The move of a file that holds more than this version knows. */
export async function moveKnown(saved: Dump, tables: StoreOptions['tables'], store: Store): Promise<MoveReport> {
  const { rows, left } = asThisVersion(saved, tables);
  const report = await moveIntoPg(rows, store);
  const said = saidLeft(left);
  return report.ok && said ? { ...report, say: `${report.say} ${said}` } : report;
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
