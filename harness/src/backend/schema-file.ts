/** Writes backend/generated/schema.ts: the same shape in Drizzle's words, for backend workers and for drizzle-kit. */
import { foldName, linkName, pgName } from './names.ts';
import { isLink, isText, type DbColumn, type DbShape } from './shape.ts';

const quoted = (value: string): string => `'${value.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
/** Keys of a schema object are strings, so no name can clash with a word of the language. */
export function schemaFile(shape: DbShape): string {
  const out = [
    '// Made by code from the app model. Do not edit: it is written again at every change of the model.',
    "import { bigint, boolean, customType, date, integer, jsonb, numeric, pgTable, primaryKey, timestamp } from 'drizzle-orm/pg-core';",
    '',
    '/** Text sorted by code point, whatever the computer\'s language. */',
    'const ctext = customType<{ data: string }>({ dataType: () => \'text COLLATE "C"\' });',
    '',
    'export const schema = {',
  ];
  for (const [thing, t] of Object.entries(shape.tables)) {
    if (t.retired) continue;
    out.push(`  ${quoted(thing)}: pgTable(${quoted(pgName(thing))}, {`, "    'id': ctext('id').primaryKey(),");
    for (const [name, c] of Object.entries(t.columns)) {
      if (c.retired || isLink(c)) continue;
      out.push(`    ${quoted(name)}: ${column(name, c)},`);
      if (isText(c)) out.push(`    ${quoted(foldName(name))}: ctext(${quoted(foldName(name))}),`);
    }
    out.push("    '_extra': jsonb('_extra'),", '  }),');
  }
  for (const [thing, t] of Object.entries(shape.tables)) {
    for (const [name, c] of Object.entries(t.columns)) {
      if (t.retired || c.retired || !isLink(c)) continue;
      const link = quoted(linkName(thing, name));
      out.push(`  ${link}: pgTable(${link}, {`, "    'from': ctext('from').notNull(),", "    'place': integer('place').notNull(),", `    'to': ctext('to').notNull(), // ${c.refers_to}`, "  }, (t) => [primaryKey({ columns: [t['from'], t['place']] })]),");
    }
  }
  return `${out.join('\n')}\n} as const;\n`;
}

function column(name: string, c: DbColumn): string {
  const n = quoted(pgName(name));
  const end = c.not_null ? '.notNull()' : '';
  if (c.many) return `jsonb(${n}).$type<unknown[]>().default([])${end}`;
  switch (c.type) {
    case 'whole_number': case 'money': return `bigint(${n}, { mode: 'number' })${end}`;
    case 'number': return `numeric(${n})${end}`;
    case 'yes_no': return `boolean(${n})${end}`;
    case 'moment': return `timestamp(${n}, { withTimezone: true, precision: 0, mode: 'string' })${end}`;
    case 'date': return `date(${n}, { mode: 'string' })${end}`;
    case 'place': case 'record': case 'other': return `jsonb(${n})${end}`;
    default: return `ctext(${n})${end}`;
  }
}
