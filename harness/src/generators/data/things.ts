/** Things as TypeScript interfaces, Zod schemas and store tables (design 2.7, 3.6). */
import type { AppModel, FieldRecord, ThingRecord } from '../../contracts/index.ts';
import { block, commentText, doc, file, fileName, ident, ordered, property, quote, sortedEntries, sortedKeys, union, importLine } from '../shared/text.ts';
import { FORMATS, typeOf, zodOf, type Shape } from './fields.ts';

export function shapeOfField(model: AppModel, thing: string, field: FieldRecord): Shape {
  const target = field.type === 'id' && field.name === 'id' ? thing : field.refers_to;
  return { type: field.type, choices: field.choices, limits: field.limits, unit: field.unit, thing: Object.hasOwn(model.things, target) ? target : '' };
}

export function thingOutputs(model: AppModel, out: Map<string, string | Uint8Array>): void {
  const names = sortedKeys(model.things);
  for (const [name, thing] of sortedEntries(model.things)) {
    ident(name);
    out.set(`shared/generated/types/${fileName(name)}.ts`, typeFile(model, name, thing));
    out.set(`shared/generated/schemas/${fileName(name)}.ts`, schemaFile(model, name, thing));
  }
  out.set('shared/generated/types/ids.ts', file([
    "/** The ID of one kind of thing. Plain text fits; the ID of another thing does not. */",
    'export type IdOf<Thing extends string> = string & { readonly __thing?: Thing };',
  ]));
  out.set('shared/generated/types/index.ts', file([
    ...names.map((name) => importLine(`{ ${name} }`, `./${name}`, true)),
    '',
    "export type { IdOf } from './ids';",
    ...names.map((name) => `export type * from './${name}';`),
    '',
    `export type ThingName = ${union(names)};`,
    'export interface Tables {',
    ...names.map((name) => `  ${name}: ${name};`),
    '}',
  ]));
  out.set('shared/generated/schemas/formats.ts', file(FORMATS));
  out.set('shared/generated/tables.ts', tablesFile(model));
}

function typeFile(model: AppModel, name: string, thing: ThingRecord): string {
  const fields = ordered(thing.fields, thing.field_order).map((key) => [key, thing.fields[key]!] as const);
  const lines = fields.flatMap(([key, field]) => {
    const about = [field.means, field.unit && `Unit: ${field.unit}.`, field.limits && `Limits: ${field.limits}.`].filter(Boolean).join(' ');
    const type = typeOf(shapeOfField(model, name, field));
    return [...doc(about, '  '), `  ${property(key)}: ${field.many ? `(${type})[]` : field.required ? type : `${type} | null`};`];
  });
  return file([
    ...(lines.some((line) => line.includes('IdOf<')) ? [importLine('{ IdOf }', './ids', true), ''] : []),
    ...doc(`${thing.label}: ${thing.means}`),
    `export interface ${name} {`, ...lines, '}',
    ...(Object.hasOwn(model.things, `${name}Id`) ? [] : ['', `export type ${name}Id = ${`import('./ids').IdOf<${quote(name)}>`};`]),
  ]);
}

function schemaFile(model: AppModel, name: string, thing: ThingRecord): string {
  const lines = ordered(thing.fields, thing.field_order).map((key) => {
    const field = thing.fields[key]!;
    const one = zodOf(shapeOfField(model, name, field));
    return `  ${property(key)}: ${field.many ? `z.array(${one})` : field.required ? one : `${one}.nullable()`},`;
  });
  return file([importLine('{ z }', 'zod'), importLine('{ f }', './formats'), '', `/** One stored ${commentText(thing.label)}. Null means no value; a list is never null. */`, `export const ${name}Schema = z.strictObject({`, ...lines, '});', 'void f;']);
}

/**
 * The model has no shape number of its own, so it is counted: 1, plus one for each change that added or altered a
 * thing or a field. The same model always gives the same number.
 */
export function shapeVersion(model: AppModel): number {
  const given = (model as { shape_version?: unknown }).shape_version;
  if (typeof given === 'number' && Number.isInteger(given) && given > 0) return given;
  const changes = new Set<string>();
  for (const thing of Object.values(model.things)) for (const by of [thing.by, ...Object.values(thing.fields).map((field) => field.by)]) if (by?.startsWith('chg_')) changes.add(by);
  return 1 + changes.size;
}

function tablesFile(model: AppModel): string {
  const tables = Object.fromEntries(sortedEntries(model.things).map(([name, thing]) => [name, {
    thing: name,
    fields: Object.fromEntries(ordered(thing.fields, thing.field_order).map((key) => {
      const field = thing.fields[key]!;
      return [key, { type: field.type, required: field.required, many: field.many, choices: field.choices, refersTo: field.refers_to }];
    })),
    unique: thing.unique.map(({ fields, when }) => ({ fields, when: when || undefined })),
    onDelete: thing.on_delete,
    states: thing.states.map((state) => state.name),
    startState: thing.states.find((state) => state.start)?.name ?? thing.states[0]?.name ?? '',
  }]));
  return file([
    importLine('{ TableSpec }', '../../runtime/contract', true),
    importLine('{ ThingName }', './types', true),
    '',
    "export type { Tables, ThingName } from './types';",
    `export const shapeVersion = ${shapeVersion(model)};`,
    `export const tables: Record<ThingName, TableSpec> = ${block(tables)};`,
  ]);
}
