/** The file of the memory store (design 3.7): temporary file, flush, rename, the one before kept, a checksum, one process. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { open, rename } from 'node:fs/promises';
import { join } from 'node:path';
import type { Dump } from '../contract';
import { StoreError } from '../contract';

/** `unknown`: what the writing version kept without knowing it (checks.unknownIn): a removed thing, a newer version's. */
export interface StoreFile { app: string; shape: number; version: string; data: string; clock_offset_ms: number; unknown?: string[]; checksum: string; tables: Dump }
const sum = (tables: Dump): string => createHash('sha256').update(JSON.stringify(tables)).digest('hex');

export function readStoreFile(path: string): StoreFile {
  const file = JSON.parse(readFileSync(path, 'utf8')) as StoreFile;
  if (!file.tables || sum(file.tables) !== file.checksum) throw new Error('the checksum does not fit');
  return file;
}

/** store.json, else the one before it, else nothing. Two bad files stop the start: what cannot be read is never overwritten. */
export function loadStoreFile(folder: string, say: (text: string) => void): StoreFile | null {
  const paths = [join(folder, 'store.json'), join(folder, 'store.prev.json')].filter((p) => existsSync(p));
  if (!paths.length) return null;
  const why: string[] = [];
  for (const path of paths) {
    try {
      const file = readStoreFile(path);
      if (why.length || path.endsWith('prev.json')) say(`the newest data file could not be used, the one before it is (${why.join('; ') || 'store.json is missing'})`);
      return file;
    } catch (error) { why.push(`${path}: ${(error as Error).message}`); }
  }
  throw new StoreError('bad_file', `the saved data cannot be read and was left as it is. ${why.join('; ')}. Bring back a good copy or move the files away`);
}

export async function saveStoreFile(folder: string, head: Omit<StoreFile, 'checksum' | 'tables'>, tables: Dump, flush: boolean): Promise<void> {
  const path = join(folder, 'store.json'), temp = join(folder, 'store.tmp');
  const file = await open(temp, 'w');
  try {
    await file.writeFile(JSON.stringify({ ...head, checksum: sum(tables), tables }));
    if (flush) await file.sync();
  } finally { await file.close(); }
  if (existsSync(path)) await rename(path, join(folder, 'store.prev.json'));
  await rename(temp, path);
}

/** One process for each data folder. A lock whose process is gone is taken over. */
export function lockFolder(folder: string): () => void {
  mkdirSync(folder, { recursive: true });
  const path = join(folder, 'store.lock');
  for (let i = 0; i < 2; i++) {
    try { writeFileSync(path, `${process.pid} ${bornAt(process.pid)}`.trim(), { flag: 'wx' }); return () => rmSync(path, { force: true }); }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
    const [pid = 0, born = 0] = readFileSync(path, 'utf8').split(' ').map(Number);
    if (!gone(pid, born)) throw new StoreError('in_use', `process ${pid} already uses ${folder}. Stop it, or give another folder`);
    rmSync(path, { force: true });
  }
  throw new StoreError('in_use', `${folder} was taken by another process at the same moment`);
}
/**
 * In a box with its own process list the numbers start again, so a killed server's number soon belongs to another program
 * (or to this one). Linux says when a process began; 0 where that is not known, and then the number alone decides.
 */
function bornAt(pid: number): number {
  if (process.platform !== 'linux') return 0;
  try { return Number(readFileSync(`/proc/${pid}/stat`, 'utf8').split(')').at(-1)!.trim().split(' ')[19]) || 0; } catch { return 0; }
}
const isAnother = (pid: number, born: number): boolean => born > 0 && bornAt(pid) > 0 && bornAt(pid) !== born;
/**
 * Whether the holder is gone, asked for up to a second: a process just killed closes its pipes before it has ended, so
 * whoever starts the server again at once can still find it there.
 */
function gone(pid: number, born: number): boolean {
  const pause = new Int32Array(new SharedArrayBuffer(4));
  for (let left = 20; ; left--) {
    if (!isAlive(pid) || isAnother(pid, born)) return true;
    if (left <= 0 || pid === process.pid) return false;
    Atomics.wait(pause, 0, 0, 50);
  }
}
function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0 || isZombie(pid)) return false;
  try { process.kill(pid, 0); return true; } catch (error) { return (error as NodeJS.ErrnoException).code === 'EPERM'; }
}
/**
 * A killed process still answers kill(0) until its parent collects it, which in a container can take seconds.
 * It can write nothing any more, so its lock is free. Linux says so in /proc; the Mac has no /proc and is asked with ps.
 */
function isZombie(pid: number): boolean {
  try {
    const state = process.platform === 'linux'
      ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(')').at(-1)! // the name before it may hold anything
      : execFileSync('ps', ['-o', 'state=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return state.trim().startsWith('Z');
  } catch { return false; } // cannot be asked, or no such process: kill(0) decides
}
