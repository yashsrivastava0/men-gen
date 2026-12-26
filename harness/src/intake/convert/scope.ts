/** What a conversion shares: the book, the screens that are built, and the lists the report needs. */
import type { FieldType } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';

export interface Scope {
  book: Book;
  built: Set<string>;
  routeName: Map<string, string>;
  guessed: string[];
  notBuilt: string[];
  /** the first built screen: where a message or a role goes when its own screen is not built */
  home: string;
}

export function makeScope(book: Book): Scope {
  const written = new Set(book.works.map((w) => w.id));
  const built = new Set(book.routes.map((r) => r.id).filter((id) => written.has(id)));
  const homes = book.people.flatMap((p) => [p.first_screen, ...p.main_places]);
  return {
    book, built, routeName: new Map(book.routes.map((r) => [r.id, r.name])), guessed: [], notBuilt: [],
    home: homes.find((id) => built.has(id)) ?? [...built].sort()[0] ?? '',
  };
}

export function screensOf(scope: Scope, ids: string[]): string[] {
  return ids.filter((id) => scope.built.has(id));
}

/** A jump to a screen that is not built stays on the screen; the loss is listed. */
export function jump(scope: Scope, target: string, from: string): string {
  if (!target || scope.built.has(target)) return target;
  scope.notBuilt.push(`${from}: the jump to ${target} (${scope.routeName.get(target) ?? 'unknown'}) stays on the screen`);
  return '';
}

/** "a=b" lines of the book as a record. */
export function pairs(lines: string[]): Record<string, string> {
  return Object.fromEntries(lines.map((line) => {
    const at = line.indexOf('=');
    return at < 0 ? [line.trim(), line.trim()] : [line.slice(0, at).trim(), line.slice(at + 1).trim()];
  }));
}

export const byKey = <T, U>(rows: T[], key: (row: T) => string, to: (row: T) => U): Record<string, U> =>
  Object.fromEntries(rows.map((row) => [key(row), to(row)]));

const SAME = new Set([
  'id', 'text', 'whole_number', 'money', 'yes_no', 'date', 'moment', 'time', 'choice', 'reference', 'picture', 'file', 'place',
]);
const OTHER: Record<string, FieldType> = { decimal: 'number', list: 'record', email: 'text', phone_number: 'text', link: 'text' };

export function fieldType(bookType: string, limits = ''): FieldType {
  if (bookType === 'text') {
    const longest = Math.max(0, ...[...limits.matchAll(/(\d+) (?:letters|characters)/g)].map((m) => Number(m[1])));
    return longest >= 200 ? 'long_text' : 'text';
  }
  return SAME.has(bookType) ? (bookType as FieldType) : (OTHER[bookType] ?? 'other');
}

export const snake = (text: string): string =>
  text.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
