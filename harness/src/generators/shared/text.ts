/**
 * How every generator writes text (design 2.7, determinism). There is no formatter to run: each generator writes
 * lines that are already formatted, by these pinned rules: 2 spaces, single quotes for our own words, JSON
 * double quotes for every string of the model, one trailing comma style, LF, one newline at the end.
 */
import { HarnessError } from '../../core/index.ts';

export const HEADER = '// GENERATED from shared/model/. Do not edit.';

/** The only way a string of the model enters code. The result is a safe literal in TypeScript, TSX and JSON. */
export function quote(value: string): string {
  return JSON.stringify(value).replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
}

/** Any JSON value as code on one line: `{ "a": 1 }`. Keys keep their order. */
export function literal(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return quote(value);
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(literal).join(', ')}]`;
  const entries = Object.entries(value).filter(([, item]) => item !== undefined);
  return entries.length ? `{ ${entries.map(([key, item]) => `${property(key)}: ${literal(item)}`).join(', ')} }` : '{}';
}

/** A JSON value as code over several lines, at most `width` letters where one line is enough. Starts without indent. */
export function block(value: unknown, indent = '', width = 100): string {
  const flat = literal(value);
  if (value === null || typeof value !== 'object' || indent.length + flat.length <= width) return flat;
  const deeper = `${indent}  `;
  if (Array.isArray(value)) return `[\n${value.map((item) => `${deeper}${block(item, deeper, width)},\n`).join('')}${indent}]`;
  const lines = Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .map(([key, item]) => `${deeper}${property(key)}: ${block(item, deeper, width)},\n`);
  return `{\n${lines.join('')}${indent}}`;
}

const NAME = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const RESERVED = new Set(
  ('break case catch class const continue debugger default delete do else enum export extends false finally for function if ' +
    'import in instanceof new null return super switch this throw true try typeof var void while with yield let static ' +
    'implements interface package private protected public await async of arguments eval undefined').split(' '),
);

/** A model name used as a TypeScript identifier. Names passed check B18; anything else is refused, never repaired. */
export function ident(name: string): string {
  if (!NAME.test(name) || RESERVED.has(name)) {
    throw new HarnessError('not_valid', `The name ${quote(name)} cannot be a name in code. Use letters, digits and "_", and no reserved word.`, { name });
  }
  return name;
}

/** A model name used as a file or folder name. */
export function fileName(name: string): string {
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(name) || name.includes('..')) {
    throw new HarnessError('not_valid', `The name ${quote(name)} cannot be a file name.`, { name });
  }
  return name;
}

/** An object key: bare where TypeScript allows it, else quoted. */
export function property(name: string): string {
  return NAME.test(name) && name !== '__proto__' ? name : name === '__proto__' ? '["__proto__"]' : quote(name);
}

/** One order on every machine: by code unit, never by locale. */
export function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function sortedKeys(record: Record<string, unknown>): string[] {
  return Object.keys(record).sort(compare);
}

export function sortedEntries<T>(record: Record<string, T>): [string, T][] {
  return Object.entries(record).sort(([a], [b]) => compare(a, b));
}

/** The keys in their reading order; keys the order list forgot follow, sorted. */
export function ordered(record: Record<string, unknown>, order: string[]): string[] {
  const listed = [...new Set(order)].filter((key) => Object.hasOwn(record, key));
  const seen = new Set(listed);
  return [...listed, ...sortedKeys(record).filter((key) => !seen.has(key))];
}

/** Model text inside a comment: one line, and nothing in it can end the comment. */
export function commentText(text: string, limit = 400): string {
  const line = text.replace(/[\u0000-\u001f\u007f\u0085\u2028\u2029\s]+/g, ' ').replaceAll('*/', '* /').replaceAll('/*', '/ *').trim();
  const letters = [...line];
  return letters.length > limit ? `${letters.slice(0, limit - 1).join('')}…` : line;
}

/** `/** text *\/` above a field, or nothing when there is no text. */
export function doc(text: string, indent = ''): string[] {
  const clean = commentText(text);
  return clean ? [`${indent}/** ${clean} */`] : [];
}

/** `// Label: text` for the facts of the book in a seed, or nothing. */
export function note(label: string, text: string, limit = 600): string[] {
  const clean = commentText(text, limit);
  return clean ? [`// ${label}: ${clean}`] : [];
}

/** One whole file: header, lines, LF, one newline at the end. */
export function file(lines: string[], header: string | null = HEADER): string {
  const body = (header === null ? lines : [header, ...lines]).join('\n').replaceAll('\r\n', '\n');
  return `${body.replace(/\n+$/, '')}\n`;
}

/** A union of string literals, or `never` when it is empty. */
export function union(values: string[]): string {
  const all = [...new Set(values)];
  return all.length ? all.map(quote).join(' | ') : 'never';
}

/** A `const` holding data, checked against its type but keeping it: `export const x: T = {…};` */
export function constant(name: string, type: string, value: unknown): string {
  return `export const ${ident(name)}: ${type} = ${block(value)};`;
}

/** An import line of a generated file. Built here so that no source of the harness holds it as text of its own. */
export function importLine(what: string, path: string, typeOnly = false): string {
  return `import ${typeOnly ? 'type ' : ''}${what} ${'from'} '${path}';`;
}
