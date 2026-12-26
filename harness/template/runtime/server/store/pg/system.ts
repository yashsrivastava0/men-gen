/** The server's own tables (../contract, systemTables). They belong to the runtime, so it makes them itself and only ever adds. */
import type { TableSpec } from '../../../contract';
import { foldName, pgName } from './names';
import { castOf, isText } from './values';

const quoted = (name: string): string => `"${name.replaceAll('"', '""')}"`;
export function systemSql(tables: Record<string, TableSpec>): string {
  const lines = ['CREATE TABLE IF NOT EXISTS "_migrations" ("name" text PRIMARY KEY, "sha256" text NOT NULL, "at" timestamptz NOT NULL DEFAULT now());',
    'CREATE TABLE IF NOT EXISTS "_store" ("key" text PRIMARY KEY, "value" text NOT NULL);'];
  for (const spec of Object.values(tables)) {
    const table = quoted(pgName(spec.thing));
    lines.push(`CREATE TABLE IF NOT EXISTS ${table} ("id" text COLLATE "C" PRIMARY KEY, "_extra" jsonb);`);
    for (const [name, field] of Object.entries(spec.fields)) {
      if (name === 'id') continue;
      const type = castOf(field);
      lines.push(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${quoted(pgName(name))} ${type === 'text' ? 'text COLLATE "C"' : type};`);
      if (isText(field)) lines.push(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${quoted(foldName(name))} text COLLATE "C";`);
    }
  }
  return lines.join('\n');
}
