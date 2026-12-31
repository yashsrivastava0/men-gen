/**
 * An addition to a built app's book (design 2.13): `records.json` with only the new and changed records, and `add.json`
 * with `{base_hash, replaces, removes, hash}`. It is merged onto the book the app was built from (after the additions
 * already in it), the merged book passes the book checks of phase 0, and it is converted as any book is.
 */
import { lstat, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { AppModel, BuildPaths, HarnessConfig } from '../contracts/index.ts';
import { HarnessError, canonicalJson, messageOf } from '../core/index.ts';
import { bookSchema, type Book } from './book-schema.ts';
import { checkLayouts, checkLookAndHoles, checkOrphans, checkWords } from './checks/content.ts';
import { checkDemo, checkFormulas } from './checks/demo.ts';
import { checkFonts } from './checks/fonts.ts';
import { checkLinks, checkNames } from './checks/links.ts';
import { checkCapabilities, shippedFonts } from './checks/machine.ts';
import { checkWhole } from './checks/source.ts';
import { convertBook } from './convert/index.ts';
import { readInputs } from './inputs.ts';
import { hashOf } from './read-book.ts';
import { selfCheck } from './self-check.ts';

type Row = Record<string, unknown>;
export interface Addition { baseHash: string; replaces: string[]; removes: string[]; records: Row }

const head = z.strictObject({ base_hash: z.string().min(1), replaces: z.array(z.string()).default([]), removes: z.array(z.string()).default([]), hash: z.string().min(1) });
const LISTS = Object.entries(bookSchema.shape).filter(([, shape]) => shape instanceof z.ZodArray).map(([name]) => name);
const shapeOfAddition = z.looseObject({
  schema: z.literal('spec.book.v1'), meta: z.looseObject({}),
  ...Object.fromEntries(LISTS.map((name) => [name, z.array(z.looseObject({})).optional()])),
});
const refused = (why: string): HarnessError => new HarnessError('refused', why);

/** The addition's own hash: the book hash rule over records.json and the rest of add.json (keys sorted, no spaces). */
export function additionHash(records: string, add: { base_hash: string; removes: string[]; replaces: string[] }): string {
  return hashOf({ 'add.json': JSON.stringify({ base_hash: add.base_hash, removes: add.removes, replaces: add.replaces }), 'records.json': records });
}

export async function readAddition(dir: string, fileMax: number): Promise<Addition> {
  const text = async (name: string) => {
    const path = join(dir, name);
    const found = await lstat(path).catch(() => null);
    if (!found?.isFile()) throw refused(`There is no ${name} in ${dir}.`);
    if (found.size > fileMax) throw refused(`${name} has ${found.size} bytes; the limit intake.file_max is ${fileMax}.`);
    return readFile(path, 'utf8');
  };
  const [records, add] = [await text('records.json'), await text('add.json')];
  const read = <T>(name: string, shape: z.ZodType<T>, raw: string): T => {
    let value: unknown;
    try { value = JSON.parse(raw, (key, v: unknown) => (key === '__proto__' ? undefined : v)); } catch (error) { throw refused(`${name} is not JSON: ${messageOf(error)}`); }
    const shaped = shape.safeParse(value);
    if (!shaped.success) throw refused(`${name} has another shape: ${shaped.error.issues.slice(0, 5).map((i) => `${i.path.join('.') || 'the file'}: ${i.message}`).join('; ')}`);
    return shaped.data;
  };
  const top = read('add.json', head, add);
  if (additionHash(records, top) !== top.hash) throw refused('The addition is not the one that was written: its own hash does not fit its files.');
  return { baseHash: top.base_hash, replaces: top.replaces, removes: top.removes, records: read('records.json', shapeOfAddition, records) as Row };
}

const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
const values = (row: Row): Row => (row['values'] ?? {}) as Row;
/** what says that two rows of a list are the same record */
function keyOf(list: string, row: Row): string {
  if (list === 'words') return `${str(row['key'])} (${str(row['language'])})`;
  if (list === 'pretend') return `${str(row['thing'])} ${str(row['set'])} ${str(values(row)['id']) || canonicalJson(row['values'])}`;
  if (list === 'recipes') return str(row['thing']);
  if (list === 'looks') return str(row['number']);
  return str(row['id']) || canonicalJson(row); // names and not_needed have no ID
}

/** The first book with one addition on top. All that is wrong is said at once. */
export function mergeBook(base: Row, add: Addition): Row {
  const rows = (book: Row, list: string) => (book[list] ?? []) as Row[];
  const problems: string[] = [];
  const highest = new Map<string, number>();
  const known = new Set<string>();
  const numbered = (id: string) => /^([A-Z]{2,4})-(\d+)$/.exec(id);
  for (const list of LISTS) for (const row of rows(base, list)) {
    const id = str(row['id']);
    known.add(id);
    const m = numbered(id);
    if (m) highest.set(m[1]!, Math.max(highest.get(m[1]!) ?? 0, Number(m[2])));
  }
  const gone = new Set(add.removes);
  for (const id of gone) if (!known.has(id)) problems.push(`${id} is to be removed, and the book has no such record.`);
  const thingIds = new Map(rows(base, 'things').concat(rows(add.records, 'things')).map((t) => [str(t['name']), str(t['id'])]));
  const goneThings = new Set([...thingIds].filter(([, id]) => gone.has(id)).map(([name]) => name));
  const removed = (list: string, row: Row): boolean => {
    if (list === 'words') { const at = str(row['where']); return gone.has(at) || gone.has(at.split('.')[0]!); }
    if (list === 'pretend' || list === 'recipes') return goneThings.has(str(row['thing']));
    return gone.has(str(row['id']));
  };
  /** the names under which `replaces` allows a change of this record */
  const owners = (list: string, row: Row): string[] => {
    if (list === 'words') return [str(row['key']), str(row['where']), str(row['where']).split('.')[0]!];
    if (list === 'pretend' || list === 'recipes') return [str(row['thing']), thingIds.get(str(row['thing'])) ?? '', str(values(row)['id'])];
    return [str(list === 'looks' ? row['number'] : row['id'])];
  };

  const out: Row = { ...base };
  for (const list of LISTS) {
    const now = rows(base, list).filter((row) => !removed(list, row));
    const place = new Map(now.map((row, i) => [keyOf(list, row), i]));
    for (const row of rows(add.records, list)) {
      const key = keyOf(list, row);
      const i = place.get(key);
      if (i !== undefined) {
        if (canonicalJson(now[i]) === canonicalJson(row)) continue;
        if (!owners(list, row).some((name) => name && add.replaces.includes(name))) problems.push(`${list}: ${key} is in the book already with other values, and \`replaces\` does not name it.`);
        now[i] = row;
      } else {
        const m = numbered(str(row['id']));
        if (m && Number(m[2]) <= (highest.get(m[1]!) ?? 0)) problems.push(`${str(row['id'])} is new but not above the highest number of its kind.`);
        place.set(key, now.length);
        now.push(row);
      }
    }
    out[list] = now;
  }
  for (const single of ['character', 'page']) if (add.records[single]) out[single] = add.records[single];
  const [was, more] = [base['meta'] as Book['meta'], add.records['meta'] as Partial<Book['meta']>];
  const screens = rows(add.records, 'works').map((w) => str(w['id']));
  out['meta'] = {
    ...was,
    ...Object.fromEntries((['name', 'language', 'chosen_look', 'look_chosen_by'] as const).filter((k) => more[k]).map((k) => [k, more[k]])),
    languages: [...new Set([...was.languages, ...(more.languages ?? [])])],
    only: was.only.length ? [...new Set([...was.only.filter((id) => !gone.has(id)), ...screens])] : [],
  };
  if (problems.length) throw refused(`The addition does not fit the book. ${problems.slice(0, 8).join(' ')}`);
  return out;
}

export interface AdditionInput {
  book: string; // the folder of the first book, as the build keeps it (live/spec)
  additions: string[]; // folders in order; the last one is the new one
  bookHash: string; // of the book the app was built from
  answers: { country: string | null; currency: string | null };
  paths: BuildPaths;
  config: HarnessConfig;
}

/**
 * `before` is the model of the book with the earlier additions, `after` the one with the new one too. `left_out` is what
 * the new one brings and a book with these screens cannot build, as intake would list it.
 */
export async function additionModels(o: AdditionInput): Promise<{ before: AppModel; after: AppModel; left_out: string[] }> {
  const { settings } = o.config;
  const records = await readFile(join(o.book, 'records.json'), 'utf8').catch(() => { throw refused('The book this app was built from is not with the app.'); });
  let raw = JSON.parse(records) as Row;
  let before = raw;
  for (const folder of o.additions) {
    const add = await readAddition(folder, settings.intake.file_max);
    if (add.baseHash !== o.bookHash) throw refused(`The addition was written for another book (${add.baseHash.slice(0, 12)}), not for the one this app was built from (${o.bookHash.slice(0, 12)}).`);
    before = raw;
    raw = mergeBook(raw, add);
  }
  const owner = await readInputs(undefined, o.paths.inputs, settings.intake.file_max);
  const convert = (book: Book) => convertBook(book, { bookHash: o.bookHash, answers: o.answers, assets: owner.assets, taste: owner.taste });
  const shaped = (value: Row): Book => {
    const book = bookSchema.safeParse(value);
    if (!book.success) throw refused(`The book with the addition has another shape: ${book.error.issues.slice(0, 5).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
    return book.data;
  };
  const book = shaped(raw);
  // the checks of the book itself; those of the folder it came in, of this computer and of the models are not run again
  const items = [
    ...checkWhole(book, { dir: o.book, book, unknown: [], problem: '', places: [], bookHash: '', expectedHash: '' }, { allowUnverified: true, screensMax: settings.intake.screens_max }),
    ...checkLinks(book), ...checkNames(book), ...checkWords(book), ...checkLayouts(book), ...checkOrphans(book), ...checkLookAndHoles(book),
    await checkCapabilities(book, o.paths), checkDemo(book), checkFormulas(book), checkFonts(book, owner.assets, await shippedFonts()),
  ];
  const blockers = items.filter((i) => i.level === 'block' && i.verdict !== 'pass');
  if (blockers.length) throw refused(`The book with the addition does not pass its checks. ${blockers.map((i) => `${i.id}: ${i.say} ${(i.places ?? []).join('; ')}`).join(' ')}`);
  const [was, made] = [convert(shaped(before)), convert(book)];
  const lost = selfCheck(made.model);
  if (lost.length) throw refused(`Some names of the book with the addition lead nowhere: ${lost.slice(0, 5).map((x) => `${x.at}: ${x.names}`).join('; ')}.`);
  return { before: was.model, after: made.model, left_out: made.notBuilt.filter((line) => !was.notBuilt.includes(line)) };
}
