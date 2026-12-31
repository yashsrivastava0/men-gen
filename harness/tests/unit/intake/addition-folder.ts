/** Additions for the Morning Bread sample book, written the way agent 3 is meant to write them (design 2.13). */
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { BuildPaths } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { additionHash } from '../../../src/intake/addition.ts';
import { readBook, type Book } from '../../../src/intake/index.ts';

export const BREAD = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25/run_01MAPJ73DC7FVQ8MSTWVDV9C6Y/book');
export type Records = Partial<Record<keyof Book, unknown>>;

export const bread = async (): Promise<Book> => JSON.parse(await readFile(join(BREAD, 'records.json'), 'utf8')) as Book;
export const breadHash = async (): Promise<string> => (await readBook(BREAD, 20_000_000)).bookHash;

/** A build folder that keeps the book it was built from, as the skeleton step leaves it. */
export async function builtFrom(): Promise<{ paths: BuildPaths; temp: string }> {
  const temp = await mkdtemp(join(tmpdir(), 'addition-'));
  const paths = buildPaths(temp, 'app');
  await mkdir(join(paths.live, 'spec'), { recursive: true });
  await cp(join(BREAD, 'records.json'), join(paths.live, 'spec', 'records.json'));
  return { paths, temp };
}

export async function additionFolder(temp: string, o: { bookHash: string; records: Records; replaces?: string[]; removes?: string[]; hash?: string }): Promise<string> {
  const dir = await mkdtemp(join(temp, 'add-'));
  const book = await bread();
  const records = JSON.stringify({ schema: book.schema, meta: book.meta, ...o.records });
  const head = { base_hash: o.bookHash, replaces: o.replaces ?? [], removes: o.removes ?? [] };
  await writeFile(join(dir, 'records.json'), records);
  await writeFile(join(dir, 'add.json'), JSON.stringify({ ...head, hash: o.hash ?? additionHash(records, head) }));
  return dir;
}

/** The lists of several sets of records, one after the other. */
export function both(...sets: Records[]): Records {
  const out: Record<string, unknown[]> = {};
  for (const set of sets) for (const [list, rows] of Object.entries(set)) out[list] = [...(out[list] ?? []), ...(rows as unknown[])];
  return out as Records;
}

/** A new screen: the phone-number screen of the book once more, under another number and name. */
export async function newScreen(id = 'SCR-031', name = 'bag_note', title = 'Note for the bag'): Promise<Records> {
  const book = await bread();
  const from = 'SCR-004';
  const route = book.routes.find((r) => r.id === from)!;
  const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value).replaceAll(from, id).replaceAll(`"${route.name}.`, `"${name}.`)) as T;
  return {
    routes: [{ ...copy(route), name, path: `/${name.replaceAll('_', '-')}`, opened_from: [], main_place: 0, main_for: [] }],
    briefs: [{ ...copy(book.briefs.find((b) => b.id === from)!), name: title }],
    works: [copy(book.works.find((w) => w.id === from)!)],
    screen_looks: [copy(book.screen_looks.find((l) => l.id === from)!)],
    words: book.words.filter((w) => w.where.split('.')[0] === from).map(copy),
  };
}

/** One more field of the order, at the end. `replaces` must name ENT-001. */
export async function newField(name = 'bag_note'): Promise<Records> {
  const order = (await bread()).things.find((t) => t.name === 'Order')!;
  const like = order.fields.find((f) => f.type === 'text') ?? order.fields.at(-1)!;
  return {
    things: [{ ...order, fields: [...order.fields, { ...like, id: `ENT-001.${name}`, name, type: 'text', required: false, choices: [], refers_to: '', means: 'what the bag should say', limits: '', formula: '' }] }],
  };
}
