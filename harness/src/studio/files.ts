/**
 * The files of builds/<app>/live, read only. Nothing outside that folder is ever read: links are not listed, and a
 * path that resolves outside it is refused. Secrets are neither listed nor served, and every text is redacted.
 */
import { constants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { redact } from '../core/index.ts';
import type { StudioFile, StudioFiles, StudioFileText } from './types.ts';

export const FILE_MAX = 1_000_000;
export const LIST_MAX = 5000;

const SKIPPED = new Set(['node_modules', '.git', '.expo', '.out', '.ssh']);
const SECRET = [
  /^\.env/, /\.env$/, /^\.npmrc$/, /^\.netrc$/, /^\.yarnrc/,
  /\.(pem|key|p12|pfx|p8|jks|keystore|mobileprovision)$/, /^id_(rsa|ed25519)/,
  /^google-services\.json$/, /^googleservice-info\.plist$/, /^credentials.*\.json$/, /^secrets\./, /^service-account.*\.json$/,
];

/** Is this one path segment never to be shown? Compared without case, as the Mac disk does. */
export function hidden(segment: string): boolean {
  const name = segment.normalize('NFKC').toUpperCase().toLowerCase();
  return SKIPPED.has(name) || SECRET.some((pattern) => pattern.test(name));
}

export async function listLive(live: string, max = LIST_MAX): Promise<StudioFiles> {
  const root = await realpath(live).catch(() => null);
  if (!root || !(await lstat(root)).isDirectory()) return { live: false, files: [], truncated: false };
  const files: StudioFile[] = [];
  let truncated = false;
  async function walk(folder: string, prefix: string): Promise<void> {
    const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
    entries.sort((a, b) => (a.name < b.name ? -1 : 1));
    for (const entry of entries) {
      if (truncated) return;
      if (hidden(entry.name) || entry.isSymbolicLink() || entry.name.includes('\\')) continue;
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path, `${prefix}${entry.name}/`);
      else if (entry.isFile()) {
        if (files.length >= max) {
          truncated = true;
          return;
        }
        const info = await lstat(path).catch(() => null); // gone while the build writes
        if (info?.isFile()) files.push({ path: prefix + entry.name, size: info.size, mtime: Math.round(info.mtimeMs) });
      }
    }
  }
  await walk(root, '');
  files.sort((a, b) => (a.path < b.path ? -1 : 1));
  return { live: true, files, truncated };
}

/** The first `max` bytes of a regular file, and whether there is more. Null when it is no regular file or is gone. */
export async function readStart(real: string, max: number): Promise<{ bytes: Buffer; more: boolean; size: number; mtime: number } | null> {
  const info = await lstat(real).catch(() => null);
  if (!info?.isFile()) return null; // a FIFO is never opened
  // no-follow and non-blocking: what was checked a moment ago may have been swapped
  const file = await open(real, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK).catch(() => null);
  if (!file) return null;
  try {
    const now = await file.stat();
    if (!now.isFile()) return null;
    const buffer = Buffer.alloc(max + 1);
    let length = 0;
    while (length < buffer.length) {
      const { bytesRead } = await file.read(buffer, length, buffer.length - length, null);
      if (!bytesRead) break;
      length += bytesRead;
    }
    return { bytes: buffer.subarray(0, Math.min(length, max)), more: length > max, size: length > max ? Math.max(now.size, length) : length, mtime: Math.round(now.mtimeMs) };
  } finally {
    await file.close();
  }
}

export type LiveRead = { ok: true; file: StudioFileText } | { ok: false; status: 400 | 403 | 404 | 413 | 415; say: string };

const no = (status: 400 | 403 | 404 | 413 | 415, say: string): LiveRead => ({ ok: false, status, say });
const NOT_THERE = 'There is no such file.';
const SECRET_SAY = 'Studio does not show this file: it may hold secrets.';
const TOO_LARGE = 'This file is too large to show here (over 1 MB).';
const NOT_TEXT = 'This is not a text file.';

export async function readLive(live: string, path: string): Promise<LiveRead> {
  const parts = path.split('/'); // a leading "/" shows as an empty first part
  if (!path || path.length > 1000 || path.includes('\\') || path.includes('\0') || parts.some((p) => p === '' || p === '.' || p === '..')) {
    return no(400, 'Give the path of a file inside the app, for example app/index.tsx.');
  }
  if (parts.some(hidden)) return no(403, SECRET_SAY);
  let root: string;
  let real: string;
  try {
    root = await realpath(live);
    real = await realpath(join(root, ...parts));
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ELOOP' ? no(403, 'This link leads nowhere.') : no(404, NOT_THERE);
  }
  if (!real.startsWith(root + sep)) return no(403, 'This link leads out of the app folder. Studio does not follow it.');
  if (relative(root, real).split(sep).some(hidden)) return no(403, SECRET_SAY); // a link inside the app to a secret
  const read = await readStart(real, FILE_MAX);
  if (!read) return no(404, NOT_THERE);
  if (read.more) return no(413, TOO_LARGE);
  if (read.bytes.includes(0)) return no(415, NOT_TEXT);
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(read.bytes);
  } catch {
    return no(415, NOT_TEXT);
  }
  return { ok: true, file: { path, size: read.size, mtime: read.mtime, text: redact(text) } };
}
