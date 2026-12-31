/** The demo sets typical, full, broken and empty (design 2.7, 3.7): dates as distances, and only rows a store can take. */
import type { AppModel, DemoRow, FieldRecord, ThingRecord } from '../../contracts/index.ts';
import { block, compare, file, ordered, quote, sortedEntries, sortedKeys, importLine } from '../shared/text.ts';
import { veryFull } from './full.ts';

export type Row = { thing: string; values: Record<string, unknown> };
export type SetName = 'typical' | 'full' | 'broken' | 'empty';
const SETS: SetName[] = ['typical', 'full', 'broken', 'empty'];
const DAY = 86_400_000;

const dayNumber = (day: string) => Math.round(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / DAY);
const signed = (n: number) => (n < 0 ? `${n}` : `+${n}`);

/** `2027-01-14` -> `@day+2`; `2027-01-11T18:40:00Z` -> `@moment-1T18:40`: the clock time as written, moved by whole days. */
export function distance(value: unknown, type: FieldRecord['type'], storyDay: string): unknown {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) return value;
  const days = signed(dayNumber(value) - dayNumber(storyDay));
  if (type === 'date') return `@day${days}`;
  return type === 'moment' ? `@moment${days}T${/T(\d{2}:\d{2})/.exec(value)?.[1] ?? '00:00'}` : value;
}

function filler(field: FieldRecord, thing: ThingRecord): unknown {
  switch (field.type) {
    case 'whole_number': case 'number': case 'money': return 0;
    case 'yes_no': return false;
    case 'choice': return (field.name === 'state' ? thing.states.find((state) => state.start)?.name : undefined) ?? field.choices[0] ?? '';
    case 'date': return '@day+0';
    case 'moment': return '@moment+0T00:00';
    case 'time': return '00:00';
    case 'record': case 'place': return {};
    default: return '';
  }
}

function fits(value: unknown, field: FieldRecord): boolean {
  if (value === null || value === undefined) return false;
  switch (field.type) {
    case 'whole_number': case 'money': return Number.isInteger(value);
    case 'number': return typeof value === 'number';
    case 'yes_no': return typeof value === 'boolean';
    case 'choice': return typeof value === 'string' && (!field.choices.length || field.choices.includes(value));
    case 'date': return typeof value === 'string' && /^@day[+-]\d+$/.test(value);
    case 'moment': return typeof value === 'string' && /^@moment[+-]\d+T\d{2}:\d{2}$/.test(value);
    case 'time': return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);
    case 'record': case 'place': return typeof value === 'object' && !Array.isArray(value);
    case 'other': return true;
    case 'id': case 'reference': return typeof value === 'string' && value !== '';
    case 'picture': case 'file': return typeof value === 'string' && !/^https?:/i.test(value); // never a made-up web address
    default: return typeof value === 'string';
  }
}

function shaped(model: AppModel, row: DemoRow): Row | null {
  const thing = Object.hasOwn(model.things, row.thing) ? model.things[row.thing] : undefined;
  if (!thing) return null;
  const values: Record<string, unknown> = {};
  for (const key of ordered(thing.fields, thing.field_order)) {
    const field = thing.fields[key]!;
    const given = Object.hasOwn(row.values, key) ? row.values[key] : undefined;
    const moved = (value: unknown) => distance(value, field.type, model.app.story_day);
    if (field.many) values[key] = (Array.isArray(given) ? given : []).map(moved).filter((value) => fits(value, field));
    else {
      const value = moved(given);
      values[key] = fits(value, field) ? value : field.required && !(field.type === 'reference' || field.type === 'id') ? filler(field, thing) : null;
    }
  }
  return typeof values.id === 'string' || !Object.hasOwn(thing.fields, 'id') ? { thing: row.thing, values } : null;
}

const inScope = (row: Row, when?: string) => !when || when.split(/\s+and\s+/).every((test) => {
  const [field = '', value = ''] = test.split('=').map((text) => text.trim());
  return String(row.values[field]) === value;
});

/** Takes out what no store would accept, again and again until nothing changes: double IDs, broken unique keys, dead references. */
function sound(model: AppModel, rows: Row[], left: string[]): Row[] {
  let kept = rows;
  for (let before = -1; before !== kept.length;) {
    before = kept.length;
    const ids = new Set(kept.map((row) => `${row.thing}/${String(row.values.id)}`));
    const taken = new Set<string>();
    kept = kept.filter((row) => {
      const thing = model.things[row.thing]!;
      const say = (why: string) => { left.push(`${row.thing} ${String(row.values.id)}: ${why}`); return false; };
      for (const [key, field] of sortedEntries(thing.fields)) {
        if (!Object.hasOwn(model.things, field.refers_to) || key === 'id') continue;
        const lives = (id: unknown) => ids.has(`${field.refers_to}/${String(id)}`);
        if (field.many) row.values[key] = (row.values[key] as unknown[]).filter(lives);
        else if (row.values[key] === null ? field.required : !lives(row.values[key])) {
          if (field.required) return say(`${key} points at nothing`);
          row.values[key] = null;
        }
      }
      const uniques = [{ fields: ['id'] }, ...thing.unique.filter((rule) => inScope(row, rule.when))];
      const keys = uniques.filter((rule) => rule.fields.every((name) => row.values[name] !== null && row.values[name] !== undefined))
        .map((rule) => JSON.stringify([row.thing, rule.fields, 'when' in rule ? rule.when : '', rule.fields.map((name) => row.values[name])]));
      if (keys.some((key) => taken.has(key))) return say('another row has the same unique value');
      keys.forEach((key) => taken.add(key));
      return true;
    });
  }
  return kept;
}

/** full and broken stand on the typical rows, so every reference has a row. A thing there is one of keeps the set's own row. */
export function demoSets(model: AppModel): { sets: Record<SetName, Row[]>; left: string[] } {
  const left: string[] = [];
  const build = (set: SetName): Row[] => {
    if (set === 'empty') return [];
    // "one for the whole app" is one; "one to three children" and "1 now, a handful over the years" are not
    const single = (thing: string) => /^(there is |only |exactly |just )*(one|1)\b(?!\s+(to|or)\b)(?!\s+for (a|an)\b)(?!.*\b(each|every|per|few|handful)\b)/i.test(model.things[thing]?.how_many ?? '');
    const own = model.demo.rows.filter((row) => row.set === set);
    const base = set === 'typical' ? [] : model.demo.rows.filter((row) => row.set === 'typical' && !(single(row.thing) && own.some((other) => other.thing === row.thing)));
    const taken = sound(model, [...own, ...base].map((row) => shaped(model, row)).filter((row) => row !== null), left);
    return (set === 'full' ? sound(model, veryFull(model, taken), left) : taken)
      .sort((a, b) => compare(a.thing, b.thing) || compare(String(a.values.id), String(b.values.id)));
  };
  return { sets: Object.fromEntries(SETS.map((set) => [set, build(set)])) as Record<SetName, Row[]>, left: [...new Set(left)].sort(compare) };
}

export function demoOutputs(model: AppModel, out: Map<string, string | Uint8Array>): void {
  const { sets, left } = demoSets(model);
  const things = sortedKeys(model.things);
  for (const thing of things) {
    const mine = Object.fromEntries(SETS.map((set) => [set, sets[set].filter((row) => row.thing === thing)]));
    out.set(`shared/generated/demo/${thing}.ts`, file([
      importLine('{ DemoRow, DemoSetName }', '../../../runtime/contract', true), '',
      `export const rows: Record<DemoSetName, DemoRow[]> = ${block(mine)};`,
    ]));
  }
  const spread = (set: SetName) => things.map((_, i) => `...thing${i + 1}.${set}`).join(', ');
  out.set('shared/generated/demo/index.ts', file([
    importLine('{ DemoRow, DemoSetName }', '../../../runtime/contract', true),
    ...things.map((thing, i) => importLine(`{ rows as thing${i + 1} }`, `./${thing}`)), '',
    'export const demoSets: Record<DemoSetName, DemoRow[]> = {',
    ...SETS.map((set) => `  ${set}: [${set === 'empty' ? '' : spread(set)}],`), '};', '',
    '/** How to make more rows, and what an empty app says: for whoever writes shared/demo/. */',
    `export const recipes: Record<string, { more: string; empty: string }> = ${block(Object.fromEntries(sortedEntries(model.demo.recipes)))};`,
    '/** Rows of the book no store can take, with the reason. */',
    `export const leftOut: string[] = [${left.map(quote).join(', ')}];`,
  ]));
}
