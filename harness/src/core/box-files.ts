/**
 * Files in a folder that model-written code can write (a copy's `.out`, a bundler's cache). A command inside the box
 * can leave a link there that leads to what the box closes, and the harness stands outside the box. So here no link is
 * followed, at no step of a path, and only regular files are read. `base` is a folder the box cannot replace.
 */
import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { copyFile, lstat, mkdir, open, readdir, rename, rm, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';

const { O_CREAT, O_DIRECTORY, O_EXCL, O_NOFOLLOW, O_NONBLOCK, O_RDONLY, O_WRONLY } = constants;
const LARGEST = 200 * 2 ** 20;
const SIDE_BY_SIDE = 32;

const refused = (path: string): Error => Object.assign(new Error(`${path} is not a plain file or folder of its own`), { code: 'ELOOP' });
/** On Linux a folder that is held open is named by its handle: whatever is put in its place later, this stays the one that was looked at. */
const named = (handle: FileHandle, path: string): string => (process.platform === 'linux' ? `/proc/self/fd/${handle.fd}` : path);
const openFolder = (path: string, follow = false): Promise<FileHandle> => open(path, O_RDONLY | O_DIRECTORY | (follow ? 0 : O_NOFOLLOW));

/** Runs `job` with a safe name of `base/path`. `make`: what is missing is made, and a link in the way is removed. */
export async function inBoxFolder<T>(base: string, path: string, job: (at: string) => Promise<T>, o: { make?: boolean } = {}): Promise<T> {
  const parts = path.split('/').filter((p) => p && p !== '.');
  if (parts.includes('..')) throw refused(path);
  let handle = await openFolder(base, true);
  let at = named(handle, base);
  try {
    for (const part of parts) {
      const next = join(at, part);
      const opened = await openFolder(next).catch(async (error: NodeJS.ErrnoException) => {
        if (!o.make) throw error;
        // a link or a file; never a folder, which another write may have made since
        if (error.code !== 'ENOENT') await rm(next, { force: true });
        await mkdir(next).catch((e: NodeJS.ErrnoException) => { if (e.code !== 'EEXIST') throw e; }); // made by another meanwhile
        return openFolder(next);
      });
      await handle.close();
      handle = opened;
      at = named(handle, next);
    }
    return await job(at);
  } finally {
    await handle.close();
  }
}

const split = (path: string): [string, string] => [path.split('/').slice(0, -1).join('/'), path.split('/').at(-1)!];

/** Never waits on a pipe, never opens a link. */
async function openPlain(path: string): Promise<FileHandle> {
  const file = await open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  if ((await file.stat()).isFile()) return file;
  await file.close();
  throw refused(path);
}

export const readBoxFile = async (base: string, path: string): Promise<string> => (await readBoxBytes(base, path)).toString('utf8');

export async function readBoxBytes(base: string, path: string): Promise<Buffer> {
  const [folder, name] = split(path);
  return inBoxFolder(base, folder, async (at) => {
    const file = await openPlain(join(at, name));
    try {
      if ((await file.stat()).size > LARGEST) throw new Error(`${path} is too large to read`);
      return await file.readFile();
    } finally {
      await file.close();
    }
  });
}

/** Whole or not at all, like writeAtomic; a link at the name is replaced, not followed. */
export async function writeBoxFile(base: string, path: string, data: string | Uint8Array): Promise<void> {
  const [folder, name] = split(path);
  await inBoxFolder(base, folder, async (at) => {
    const temp = join(at, `${name}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
    const file = await open(temp, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0o666);
    try {
      await file.writeFile(data);
    } finally {
      await file.close();
    }
    await rename(temp, join(at, name)).catch(async (error: unknown) => {
      await rm(temp, { force: true });
      throw error;
    });
  }, { make: true });
}

/** An empty folder of its own; what had its name is gone. */
export async function freshBoxFolder(base: string, path: string): Promise<void> {
  await removeBoxPath(base, path);
  await inBoxFolder(base, path, async () => undefined, { make: true });
}

export async function removeBoxPath(base: string, path: string): Promise<void> {
  const [folder, name] = split(path);
  await inBoxFolder(base, folder, (at) => rm(join(at, name), { recursive: true, force: true })).catch((error: NodeJS.ErrnoException) => {
    if (!['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code ?? '')) throw error; // there is no such folder, or a link stands for it
  });
}

/** Copies folders and regular files, nothing else; `to` is the harness's own. Gives the paths of the copied files. */
export async function copyFromBox(base: string, path: string, to: string, only?: RegExp): Promise<string[]> {
  const copied: string[] = [];
  const walk = (from: string, name: string, into: string): Promise<void> => inBoxFolder(from, name, async (at) => {
    await mkdir(into, { recursive: true });
    const entries = await readdir(at, { withFileTypes: true });
    const one = async (entry: (typeof entries)[number]): Promise<void> => {
      if (entry.isDirectory()) return walk(at, entry.name, join(into, entry.name));
      if (!entry.isFile() || (only && !only.test(entry.name))) return;
      const file = await openPlain(join(at, entry.name));
      try {
        await copyFile(named(file, join(at, entry.name)), join(into, entry.name), constants.COPYFILE_FICLONE);
      } finally {
        await file.close();
      }
      copied.push(join(into, entry.name).slice(to.length + 1));
    };
    for (let i = 0; i < entries.length; i += SIDE_BY_SIDE) await Promise.all(entries.slice(i, i + SIDE_BY_SIDE).map(one));
  });
  await walk(base, path, to);
  return copied.sort();
}

/** Is there a regular file, with no link on the way? */
export async function hasBoxFile(base: string, path: string): Promise<boolean> {
  const [folder, name] = split(path);
  return inBoxFolder(base, folder, async (at) => (await lstat(join(at, name))).isFile()).catch(() => false);
}

/** Puts a folder the harness made aside into its place in `base`, at once. */
export async function moveIntoBox(from: string, base: string, path: string): Promise<void> {
  const [folder, name] = split(path);
  await inBoxFolder(base, folder, async (at) => {
    await rm(join(at, name), { recursive: true, force: true });
    await rename(from, join(at, name));
  }, { make: true });
}
