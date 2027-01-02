/** Calls: the call table, their types and Zod schemas, and the server's registry (design 2.7, 3.2, 3.5). */
import type { AppModel, CallField, CallRecord } from '../../contracts/index.ts';
import { personIn, signsIn, wholeRow } from '../../core/index.ts';
import { block, compare, doc, file, fileName, ident, ordered, property, quote, sortedEntries, union, importLine } from '../shared/text.ts';
import { thingBehind, typeOf, zodOf, type Shape } from './fields.ts';

type Fields = Record<string, CallField>;
interface Node { name: string; field: CallField; children: Node[] }

/** Rows of a list name their list in `of`; a key may carry it in front (`breads.bread`) when two lists share a name. */
export function tree(fields: Fields, order: string[], keep: (field: CallField) => boolean): Node[] {
  const keys = ordered(fields, order).filter((key) => keep(fields[key]!));
  const nameOf = (key: string) => key.slice(key.lastIndexOf('.') + 1);
  // the key that is exactly `of` first: a row's field may end with the name of an answer beside it (`bookings.gym_class`)
  const isParent = (key: string, of: string) => (keys.includes(of) ? key === of : nameOf(key) === of);
  const below = (parent: string | null, seen: string[]): Node[] => {
    const found = new Map<string, Node>();
    for (const key of keys) {
      const { of } = fields[key]!;
      const known = of !== '' && keys.some((other) => other !== key && isParent(other, of));
      const mine = parent === null ? !known : known && isParent(parent, of) && !seen.includes(key);
      if (mine && !found.has(nameOf(key))) found.set(nameOf(key), { name: nameOf(key), field: fields[key]!, children: below(key, [...seen, key]) });
    }
    return [...found.values()];
  };
  return below(null, []);
}

/** `task` that refers to Task.id is the whole task as stored; `doer`, `sent_order` and every row's reference are IDs. */
function wholeThing(model: AppModel, node: Node, nested: boolean): string {
  const thing = nested ? '' : wholeRow(node.field, node.name);
  return thing && Object.hasOwn(model.things, thing) ? thing : '';
}
const shapeOf = (model: AppModel, field: CallField): Shape => ({ type: field.type, choices: field.choices, limits: '', unit: '', thing: thingBehind(model, field.ref) });

function typeText(model: AppModel, nodes: Node[], answers: boolean, indent: string, nested = false): string {
  if (!nodes.length) return 'Record<string, never>';
  const lines = nodes.flatMap((node) => {
    const whole = answers ? wholeThing(model, node, nested) : '';
    const more = whole ? node.children.filter((child) => !Object.hasOwn(model.things[whole]!.fields, child.name)) : node.children;
    const rows = more.length ? typeText(model, more, answers, `${indent}  `, true) : '';
    const one = whole ? `Tables[${quote(whole)}]${rows && ` & ${rows}`}` : rows || typeOf(shapeOf(model, node.field));
    const type = node.field.many ? `(${one})[]` : node.field.required ? one : `${one} | null`;
    return [...doc(node.field.means, `${indent}  `), `${indent}  ${property(node.name)}${node.field.required || (answers && node.field.many) ? '' : '?'}: ${type};`];
  });
  return `{\n${lines.join('\n')}\n${indent}}`;
}
function zodText(model: AppModel, nodes: Node[], answers: boolean, indent: string, nested = false): string {
  const lines = nodes.map((node) => {
    const whole = answers ? wholeThing(model, node, nested) : '';
    const more = whole ? node.children.filter((child) => !Object.hasOwn(model.things[whole]!.fields, child.name)) : node.children;
    const rows = more.length ? zodText(model, more, answers, `${indent}  `, true) : '';
    const one = whole ? `${whole}Schema${rows && `.extend(${rows}.shape)`}.strip()` : rows || zodOf(shapeOf(model, node.field));
    const type = node.field.many ? `z.array(${one})` : one;
    const loose = node.field.required ? '' : node.field.many ? (answers ? '.default([])' : '.optional()') : '.nullish()';
    return `${indent}  ${property(node.name)}: ${type}${loose},\n`;
  });
  // what comes in is refused when a name is unknown; an answer only loses what the call does not name
  const kind = answers ? 'z.object' : 'z.strictObject';
  return lines.length ? `${kind}({\n${lines.join('')}${indent}})` : `${kind}({})`;
}

export const pathFields = (path: string) => [...path.matchAll(/\{([^}]+)\}/g)].map((found) => found[1]!);

export function callOutputs(model: AppModel, out: Map<string, string | Uint8Array>): void {
  const areas = new Map<string, [string, CallRecord][]>();
  for (const [name, call] of sortedEntries(model.calls)) {
    ident(name);
    areas.set(fileName(call.area), [...(areas.get(call.area) ?? []), [name, call]]);
  }
  const list = [...areas.keys()].sort(compare);
  for (const area of list) {
    out.set(`shared/generated/calls/${area}.ts`, callFile(model, areas.get(area)!));
    out.set(`shared/generated/schemas/calls/${area}.ts`, schemaFile(model, areas.get(area)!));
  }
  const at = (area: string) => `area${list.indexOf(area) + 1}`;
  out.set('shared/generated/calls/index.ts', file([
    importLine('{ CallSpec }', '../../../runtime/contract', true),
    ...list.map((area) => importLine(`{ calls as ${at(area)}, type Types as Types${list.indexOf(area) + 1} }`, `./${area}`)), '',
    `export type CallName = ${union(Object.keys(model.calls).sort(compare))};`,
    `export interface CallTypes${list.length ? ` extends ${list.map((_, i) => `Types${i + 1}`).join(', ')}` : ''} {}`,
    `export const calls: Record<CallName, CallSpec> = { ${list.map((area) => `...${at(area)}`).join(', ')} };`,
  ]));
  const things = Object.keys(model.things).sort(compare);
  const spread = (part: string) => `{ ${list.map((area) => `...${at(area)}.${part}`).join(', ')} }`;
  out.set('shared/generated/schemas/index.ts', file([
    ...things.map((name) => importLine(`{ ${name}Schema }`, `./${name}`)),
    ...list.map((area) => importLine(`* as ${at(area)}`, `./calls/${area}`)), '',
    `export const things = { ${things.map((name) => `${name}: ${name}Schema`).join(', ')} };`,
    `export const inputs = ${spread('inputs')};`,
    `export const outputs = ${spread('outputs')};`,
    '/** call -> error code -> the value that comes with it */',
    `export const errorValues = ${spread('errorValues')};`,
  ]));
  out.set('shared/generated/server/registry.ts', file([
    '/** Server only: where the code of each call is. */',
    'export const handlers = {',
    ...sortedEntries(model.calls).map(([name, call]) => `  ${name}: () => ${'import'}(${`'../../calls/${call.area}/${name}'`}),`),
    '};',
  ]));
}

function callFile(model: AppModel, rows: [string, CallRecord][]): string {
  const specs = Object.fromEntries(rows.map(([name, call]) => [name, {
    name, id: call.id, method: call.method, path: call.path, pathFields: pathFields(call.path), area: call.area, signIn: call.sign_in, signsIn: signsIn(model, name) || undefined, personIn: personIn(model, name) ?? undefined,
    roles: call.who.map((who) => model.roles[who]?.name ?? who), writes: call.writes, repeat: call.repeat, keyField: call.repeat === 'key' ? call.key_field : '',
    timeLimitMs: call.time_limit_ms, live: call.live, refreshMs: call.refresh_ms, reloads: call.reloads,
    errors: Object.fromEntries(sortedEntries(call.errors).map(([code, error]) => [code, error.status])),
  }]));
  const types = rows.flatMap(([name, call]) => [
    ...doc(call.does, '  '), `  ${name}: {`,
    `    in: ${typeText(model, tree(call.in, call.in_order, () => true), false, '    ')};`,
    `    out: ${typeText(model, tree(call.out, call.out_order, (field) => !field.with_error), true, '    ')};`,
    `    err: ${union(Object.keys(call.errors).sort(compare))};`, '  };',
  ]);
  const body = types.join('\n');
  return file([
    importLine('{ CallSpec }', '../../../runtime/contract', true),
    ...(body.includes('IdOf<') ? [importLine('{ IdOf }', '../types/ids', true)] : []),
    ...(body.includes('Tables[') ? [importLine('{ Tables }', '../types', true)] : []), '',
    'export interface Types {', ...types, '}', '',
    `export const calls: Record<${union(rows.map(([name]) => name))}, CallSpec> = ${block(specs)};`,
  ]);
}

function schemaFile(model: AppModel, rows: [string, CallRecord][]): string {
  const codes = (call: CallRecord) => [...new Set(Object.values(call.out).map((field) => field.with_error).filter(Boolean))].sort(compare);
  const body = [
    'export const inputs = {', ...rows.map(([name, call]) => `  ${name}: ${zodText(model, tree(call.in, call.in_order, () => true), false, '  ')},`), '};', '',
    'export const outputs = {', ...rows.map(([name, call]) => `  ${name}: ${zodText(model, tree(call.out, call.out_order, (field) => !field.with_error), true, '  ')},`), '};', '',
    'export const errorValues = {',
    ...rows.filter(([, call]) => codes(call).length).flatMap(([name, call]) => [`  ${name}: {`, ...codes(call).map((code) => `    ${property(code)}: ${zodText(model, tree(call.out, call.out_order, (field) => field.with_error === code), true, '    ', true)},`), '  },']), '};',
  ];
  const text = body.join('\n');
  return file([importLine('{ z }', 'zod'), ...(text.includes('f.') ? [importLine('{ f }', '../formats')] : []), ...Object.keys(model.things).sort(compare).filter((name) => new RegExp(`\\b${name}Schema\\b`).test(text)).map((name) => importLine(`{ ${name}Schema }`, `../${name}`)), '', ...body]);
}
