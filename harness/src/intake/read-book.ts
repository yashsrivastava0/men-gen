/** Reads the book folder: finds records.json, checks size, shape and hash (design 2.1, 2.3, check B1 and B3). */
import { lstat, readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { exists, messageOf, sha256 } from '../core/index.ts';
import { bookSchema, unknownKeys, type Book } from './book-schema.ts';

export interface ReadBook {
  dir: string;
  book: Book | null;
  unknown: string[];
  problem: string; // '' when the shape passes
  places: string[];
  bookHash: string; // of the folder as it is on disk
  expectedHash: string; // package_hash of the run's run.json, or ''
}

export async function readBook(bookDir: string, fileMax: number): Promise<ReadBook> {
  const dir = (await exists(join(bookDir, 'records.json'))) ? bookDir : join(bookDir, 'book');
  const none = { dir, book: null, unknown: [], places: [], bookHash: '', expectedHash: '' };
  const files: Record<string, string> = {};
  try {
    await collect(dir, '', files, fileMax);
  } catch (error) {
    return { ...none, problem: messageOf(error) };
  }
  const text = files['records.json'];
  if (text === undefined) return { ...none, problem: `There is no records.json in ${bookDir}.` };
  const read = { ...none, bookHash: hashOf(files), expectedHash: await expected(dir) };
  let raw: unknown;
  try {
    raw = JSON.parse(text, (key, value: unknown) => (key === '__proto__' ? undefined : value));
  } catch (error) {
    return { ...read, problem: `records.json is not JSON: ${messageOf(error)}` };
  }
  const shaped = bookSchema.safeParse(raw);
  if (!shaped.success) {
    const places = shaped.error.issues.map((i) => `${i.path.join('.') || 'the file'}: ${i.message}`);
    return { ...read, problem: `records.json has another shape in ${places.length} place(s).`, places };
  }
  return { ...read, book: shaped.data, unknown: unknownKeys(raw as Record<string, unknown>), problem: '' };
}

async function collect(dir: string, below: string, files: Record<string, string>, fileMax: number): Promise<void> {
  for (const entry of await readdir(join(dir, below), { withFileTypes: true })) {
    const path = below ? `${below}/${entry.name}` : entry.name;
    if (entry.name === '.DS_Store') continue;
    if (entry.isSymbolicLink()) throw new Error(`The book folder holds a link: ${path}.`);
    if (entry.isDirectory()) { await collect(dir, path, files, fileMax); continue; }
    const { size } = await lstat(join(dir, path));
    if (size > fileMax) throw new Error(`${path} has ${size} bytes; the limit intake.file_max is ${fileMax}.`);
    files[path] = await readFile(join(dir, path), 'utf8');
  }
}

async function expected(dir: string): Promise<string> {
  const run = await readFile(join(dirname(dir), 'run.json'), 'utf8').catch(() => '');
  try {
    const value = (JSON.parse(run) as { package_hash?: unknown }).package_hash;
    return typeof value === 'string' ? value : '';
  } catch {
    return '';
  }
}

/** Ported from canon.py: canonical JSON of {path: text}, LF, no trailing spaces on a line, one final newline, SHA-256. */
export function hashOf(files: Record<string, string>): string {
  const body = Object.keys(files).sort(byCodePoint).map((path) => `${pythonJson(path)}:${pythonJson(files[path]!)}`).join(',');
  return sha256(`${`{${body}}`.split('\n').map((l) => l.replace(/\s+$/u, '')).join('\n')}\n`);
}

/** json.dumps(ensure_ascii=False): the same as JSON.stringify for all text without lone surrogates. */
const pythonJson = (text: string): string => JSON.stringify(text);

function byCodePoint(a: string, b: string): number {
  return Buffer.compare(Buffer.from(a), Buffer.from(b));
}
