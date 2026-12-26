/** Which folder a build gets: a short name made from the book's app name, and the names that are taken (design 2.14). */
import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { exists, HarnessError, messageOf, newId, readJson } from '../core/index.ts';

const LONGEST = 40;

/** "Box by Box" -> "box-by-box". A name with no Latin letters gives ''. */
export function slugOf(name: string): string {
  const plain = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const slug = plain.replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return /[a-z]/.test(slug) ? slug.slice(0, LONGEST).replace(/-+$/, '') : '';
}

/** The names of the builds below `builds/`, sorted. A folder without a build (a refused book leaves one) can be used again. */
export async function usedNames(buildsDir: string): Promise<string[]> {
  if (!(await exists(buildsDir))) return [];
  const entries = await readdir(buildsDir, { withFileTypes: true });
  const names = entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name);
  const isBuild = await Promise.all(names.map(async (n) => await exists(join(buildsDir, n, 'state', 'build.json')) || await exists(join(buildsDir, n, 'live'))));
  return names.filter((_, i) => isBuild[i]).sort();
}

/** The first free name: box-by-box, box-by-box-2, box-by-box-3 … The Mac disk ignores case, so we do too. */
export function freeName(wanted: string, used: string[]): string {
  const taken = new Set(used.map((name) => name.toLowerCase()));
  if (!taken.has(wanted.toLowerCase())) return wanted;
  let n = 2;
  while (taken.has(`${wanted}-${n}`.toLowerCase())) n += 1;
  return `${wanted}-${n}`;
}

/** `bookDir` may be the run folder or its `book/` folder; the answer is the folder that holds records.json. */
export async function bookFolder(bookDir: string): Promise<string> {
  for (const dir of [bookDir, join(bookDir, 'book')]) if (await exists(join(dir, 'records.json'))) return dir;
  throw new HarnessError('not_found', `There is no records.json in ${bookDir}. Give the folder of a build book.`);
}

/** The app's name as the book writes it. */
export async function bookAppName(bookDir: string): Promise<string> {
  const file = join(await bookFolder(bookDir), 'records.json');
  const book = await readJson<{ meta?: { name?: unknown } }>(file).catch((error: unknown) => {
    throw new HarnessError('bad_book', `${file} cannot be read: ${messageOf(error)}`);
  });
  const name = book.meta?.name;
  if (typeof name !== 'string' || !name.trim()) throw new HarnessError('bad_book', `${file} gives no app name (meta.name).`);
  return name.trim();
}

export interface BuildOptions { app: string; name: string; used: string[] }

/** The folder name for a new build of this book. With `wanted` the user's own name is used, and must be free. */
export async function buildOptions(buildsDir: string, bookDir: string, wanted?: string): Promise<BuildOptions> {
  const [name, used] = await Promise.all([bookAppName(bookDir), usedNames(buildsDir)]);
  if (wanted !== undefined) {
    const app = appFolderName(wanted);
    if (freeName(app, used) !== app) throw new HarnessError('name_taken', `A build named "${app}" exists. Choose another name, or resume that build.`);
    return { app, name, used };
  }
  return { app: freeName(slugOf(name) || newId('bld').toLowerCase().replace('_', '-'), used), name, used };
}

/** A name given by a person must be one plain folder name; it never leaves `builds/`. */
export function appFolderName(app: string): string {
  if (!/^[a-z0-9][a-z0-9_-]*$/i.test(app) || basename(app) !== app) {
    throw new HarnessError('bad_args', `"${app}" is not a folder name. Use letters, digits and "-".`);
  }
  return app;
}
