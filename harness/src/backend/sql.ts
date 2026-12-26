/** Pieces of a database shape as SQL statements. Every name is quoted, every pointer is checked at commit (design 3.6, row 5). */
import { HarnessError } from '../core/index.ts';
import { checkName, foldName, id, keyName, linkName, pgName, text } from './names.ts';
import { isLink, isText, type DbColumn, type DbTable } from './shape.ts';

const TEXT = 'text COLLATE "C"'; // sorted by code point, never by a language of the computer

export function sqlType(c: DbColumn): string {
  if (c.many || c.type === 'place' || c.type === 'record' || c.type === 'other') return 'jsonb';
  switch (c.type) {
    case 'whole_number': case 'money': return 'bigint';
    case 'number': return 'numeric';
    case 'yes_no': return 'boolean';
    case 'moment': return 'timestamptz(0)';
    case 'date': return 'date';
    default: return TEXT;
  }
}
const at = (thing: string): string => id(pgName(thing));

export function createTable(thing: string, t: DbTable): string[] {
  const lines = ['"id" text COLLATE "C" PRIMARY KEY'];
  for (const [name, c] of Object.entries(t.columns)) lines.push(...columnLines(name, c));
  lines.push('"_extra" jsonb'); // what a newer version stored, kept untouched
  return [`CREATE TABLE ${at(thing)} (\n  ${lines.join(',\n  ')}\n);`];
}
function columnLines(name: string, c: DbColumn): string[] {
  if (isLink(c)) return [];
  const own = `${id(pgName(name))} ${sqlType(c)}${c.many ? " DEFAULT '[]'::jsonb" : ''}${c.not_null ? ' NOT NULL' : ''}`;
  return isText(c) ? [own, `${id(foldName(name))} ${TEXT}`] : [own];
}
export const addColumn = (thing: string, name: string, c: DbColumn): string[] =>
  columnLines(name, c).map((line) => `ALTER TABLE ${at(thing)} ADD COLUMN ${line};`);

/** Everything that hangs on a column: known choices, the pointer, the link table. Written after every table exists. */
export function columnRules(thing: string, name: string, c: DbColumn): string[] {
  const column = id(pgName(name));
  if (isLink(c)) {
    const link = linkName(thing, name);
    return [
      `CREATE TABLE ${id(link)} (\n  "from" text COLLATE "C" NOT NULL REFERENCES ${at(thing)} ("id") ON DELETE CASCADE,\n  "place" integer NOT NULL,\n  "to" text COLLATE "C" NOT NULL,\n  PRIMARY KEY ("from", "place"),\n  CONSTRAINT ${id(keyName(thing, name))} FOREIGN KEY ("to") REFERENCES ${at(c.refers_to)} ("id") DEFERRABLE INITIALLY DEFERRED\n);`,
      `CREATE INDEX ${id(pgName(`${link}__to`))} ON ${id(link)} ("to");`,
    ];
  }
  if (c.type === 'reference') {
    return [`ALTER TABLE ${at(thing)} ADD CONSTRAINT ${id(keyName(thing, name))} FOREIGN KEY (${column}) REFERENCES ${at(c.refers_to)} ("id") DEFERRABLE INITIALLY DEFERRED;`];
  }
  if (c.type === 'choice' && c.choices.length) {
    const known = c.many ? `${column} <@ ${text(JSON.stringify(c.choices))}::jsonb` : `${column} IN (${c.choices.map(text).join(', ')})`;
    return [`ALTER TABLE ${at(thing)} ADD CONSTRAINT ${id(checkName(thing, name))} CHECK (${known});`];
  }
  return [];
}

export function createUnique(name: string, thing: string, u: { fields: string[]; when: string }, t: DbTable): string {
  const columns = u.fields.map((f) => id(f !== 'id' && isText(t.columns[f]!) ? foldName(f) : pgName(f)));
  return `CREATE UNIQUE INDEX ${id(name)} ON ${at(thing)} (${columns.join(', ')})${u.when ? ` WHERE ${conditionSql(thing, u.when, t)}` : ''};`;
}
export function createIndex(name: string, thing: string, fields: string[], t: DbTable): string {
  const columns = fields.map((f) => id(f !== 'id' && isText(t.columns[f]!) ? foldName(f) : pgName(f)));
  return `CREATE INDEX ${id(name)} ON ${at(thing)} (${columns.join(', ')});`;
}

/** "state=open", "state!=deleted", several joined by " and ". Anything else is refused, never guessed. */
export function conditionSql(thing: string, when: string, t: DbTable): string {
  return when.split(/\s+and\s+/i).map((part) => {
    const found = /^\s*([A-Za-z_]\w*)\s*(!=|=)\s*(.*?)\s*$/.exec(part);
    const column = found && t.columns[found[1]!];
    if (!found || !column || column.many) throw new HarnessError('bad_model', `The condition "${when}" on ${thing} cannot be read. Write field=value or field!=value, joined by " and ".`);
    const [, name, sign, value] = found as unknown as [string, string, string, string];
    const literal = column.type === 'yes_no' ? (value === 'true' ? 'true' : 'false') : text(value);
    return sign === '=' ? `${id(pgName(name))} = ${literal}` : `${id(pgName(name))} IS DISTINCT FROM ${literal}`;
  }).join(' AND ');
}
