/** Small helpers to write source text. Book words enter code only through `q` (design 2.7). */

/** A string as a TypeScript literal. */
export function q(text: string): string {
  return `'${JSON.stringify(text).slice(1, -1).replaceAll('\\"', '"').replaceAll("'", "\\'")}'`;
}

export const isName = (text: string): boolean => /^[A-Za-z_$][\w$]*$/.test(text);

/** An object key: bare when it can be. */
export const key = (text: string): string => (isName(text) ? text : q(text));

/** `row.title` or `row['own-name']`. */
export const dot = (object: string, field: string): string => (isName(field) ? `${object}.${field}` : `${object}[${q(field)}]`);

/** 'still-packed', 'openTaskAgain', 'own_room' -> lower-case word lists. */
export function wordsOf(text: string): string[] {
  return text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

export function pascal(text: string): string {
  const name = wordsOf(text).map((w) => w[0]!.toUpperCase() + w.slice(1)).join('');
  return /^[A-Za-z]/.test(name) ? name : `X${name}`;
}

export function camel(text: string): string {
  const name = pascal(text);
  return name[0]!.toLowerCase() + name.slice(1);
}

/** The part of an element ID after its screen: 'SCR-006.done' -> 'done'. */
export const tail = (id: string): string => id.slice(id.indexOf('.') + 1);

/** The last step of a dotted name: 'tasks.title' -> 'title'. */
export const last = (name: string): string => name.slice(name.lastIndexOf('.') + 1);

/** A comment line that cannot end its own comment. */
export const safe = (text: string): string => text.replace(/\s+/g, ' ').replaceAll('*/', '* /').trim();

export const file = (lines: (string | false | null | undefined)[]): string =>
  `${lines.filter((l): l is string => typeof l === 'string').join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;

export const indent = (text: string, by: number): string =>
  text.split('\n').map((l) => (l ? ' '.repeat(by) + l : l)).join('\n');

export const sorted = <T>(record: Record<string, T>): [string, T][] =>
  Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** The first number in a book sentence such as "at most 300 tasks". */
export function mostOf(text: string): number | null {
  const found = /(?:at most|no more than|up to|maximum(?: of)?|longest)\s+(\d+)/i.exec(text) ?? /(\d+)\s+at (?:the )?most/i.exec(text);
  return found ? Number(found[1]) : null;
}
