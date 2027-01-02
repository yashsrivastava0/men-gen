import { randomBytes } from 'node:crypto';
import { mkdir, open, readFile, readdir, rename, rm, stat } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

export async function exists(path: string): Promise<boolean> {
  return stat(path).then(() => true, () => false);
}

/** Whole or not at all: temp file beside the target, flush to disk, rename. */
export async function writeAtomic(path: string, data: string | Uint8Array): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  const file = await open(temp, 'w');
  try {
    await file.writeFile(data);
    await file.sync();
  } finally {
    await file.close();
  }
  await rename(temp, path).catch(async (error) => {
    await rm(temp, { force: true });
    throw error;
  });
}

export async function readJson<T>(path: string): Promise<T> {
  return JSON.parse(await readFile(path, 'utf8')) as T;
}

/** Rows of a .jsonl file. A half-written last line (a crash) is dropped, never an error. */
export async function readJsonLines<T>(path: string): Promise<T[]> {
  const text = await readFile(path, 'utf8').catch(() => '');
  const lines = text.split('\n');
  const rows: T[] = [];
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    try {
      rows.push(JSON.parse(line) as T);
    } catch (error) {
      if (i < lines.length - 1) throw error;
    }
  });
  return rows;
}

/** Every file below `dir`, as paths with `/`, sorted. Skips the folder names given. Links are not followed. */
export async function listFiles(dir: string, skip: string[] = ['node_modules', '.git', '.out', '.expo']): Promise<string[]> {
  const found: string[] = [];
  async function walk(folder: string): Promise<void> {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (skip.includes(entry.name)) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() || entry.isSymbolicLink()) found.push(relative(dir, path).split(sep).join('/'));
    }
  }
  await walk(dir);
  return found.sort();
}
