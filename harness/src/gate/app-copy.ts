/** A plain folder copy of an app, without git and without build output, with the libraries linked. */
import { constants } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import { relative } from 'node:path';
import type { GateDeps } from './types.ts';

const SKIP = new Set(['.git', 'node_modules', '.out', '.expo']);

export async function copyApp(d: GateDeps, from: string, to: string): Promise<void> {
  await rm(to, { recursive: true, force: true });
  await mkdir(to, { recursive: true });
  await cp(from, to, { recursive: true, mode: constants.COPYFILE_FICLONE, filter: (path) => !SKIP.has(relative(from, path).split('/')[0]!) });
  await d.workspace.linkLibraries(to);
}
