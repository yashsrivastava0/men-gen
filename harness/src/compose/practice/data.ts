/** The data worker: more rows for the full set, made from the book's own rows, so that lists are long enough to scroll. */
import type { AppModel, ThingRecord } from '../../contracts/index.ts';
import { demoSets } from './once.ts';
import { personThing, scopeOf } from './sense.ts';
import { file, q } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

const MORE = 6; // rows for each thing

export function data(model: AppModel): PracticeAnswer {
  const { sets } = demoSets(model);
  const person = personThing(model);
  const rows: { thing: string; values: Record<string, unknown> }[] = [];
  for (const thing of Object.keys(model.things).sort()) {
    const record = model.things[thing]!;
    // people and their groups stay as the book wrote them; a thing of nobody would be seen by nobody
    if (thing === person || !scopeOf(model, thing) || scopeOf(model, thing)!.field === 'id' || !record.fields['id']) continue;
    const own = sets.full.filter((row) => row.thing === thing);
    const model0 = own[0];
    if (!model0 || own.length >= MORE * 2) continue;
    for (let n = 1; n <= MORE; n += 1) {
      const values = another(record, own.map((row) => row.values), (n - 1) % own.length, n);
      if (values) rows.push({ thing, values });
    }
  }
  return answer([{
    path: 'shared/demo/index.ts',
    content: file([
      '/** More demo rows beside those of the book, made from them. Dates are distances: `@day+3`, `@moment-1T18:40`. */',
      "import type { DemoRow, DemoSetName } from '../../runtime/contract';",
      '',
      'const more: DemoRow[] = [',
      ...rows.map((row) => `  { thing: ${q(row.thing)}, values: ${JSON.stringify(row.values)} },`),
      '];',
      '',
      '/** The typical set is the book\'s own; the broken and the empty one must stay as they are. */',
      'export const extra: Record<DemoSetName, DemoRow[]> = { typical: [], full: more, broken: [], empty: [] };',
    ]),
  }], rows.length ? `The full set has ${rows.length} more rows.` : "The book's own rows are enough; nothing was added.");
}

/** The same row again with its own ID and its own unique values; null when a unique value cannot be changed safely. */
function another(record: ThingRecord, rows: Record<string, unknown>[], at: number, n: number): Record<string, unknown> | null {
  const from = rows[at]!;
  const values: Record<string, unknown> = { ...from, id: `${String(from['id'])}-more-${n}` };
  // above every number that is there, so two copies never meet
  const fresh = (name: string): number => Math.max(0, ...rows.map((row) => Number(row[name]) || 0)) + n;
  for (const rule of record.unique) {
    if (rule.fields.includes('id')) continue;
    // one changed field is enough; a reference would point at nothing
    const field = rule.fields.map((name) => record.fields[name]).find((f) => f && f.name !== 'id' && ['text', 'long_text', 'whole_number', 'id'].includes(f.type));
    if (!field) return null;
    const old = values[field.name];
    if (old === null || old === undefined) continue;
    values[field.name] = typeof old === 'number' ? fresh(field.name) : `${String(old)} ${n + 1}`;
  }
  for (const f of Object.values(record.fields)) {
    if (/_key$/.test(f.name) && typeof values[f.name] === 'string') values[f.name] = `${String(values[f.name])}-more-${n}`;
    if (f.type === 'whole_number' && /^(number|position|order|rank)$/.test(f.name) && values[f.name] === from[f.name]) values[f.name] = fresh(f.name);
  }
  return values;
}
