/** What builds an app, as `build.json` records it: a build begun with other values is not simply continued (design 4.14, M1). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BuildRecord } from '../contracts/index.ts';
import { sha256 } from './hash.ts';
import { HARNESS_ROOT } from './paths.ts';

export async function currentVersions(root = HARNESS_ROOT): Promise<BuildRecord['versions']> {
  const text = (path: string): Promise<string> => readFile(join(root, path), 'utf8').catch(() => '');
  const version = async (path: string): Promise<string> => String((JSON.parse((await text(path)) || '{}') as { version?: unknown }).version ?? '');
  const mark = async (...paths: string[]): Promise<string> => sha256((await Promise.all(paths.map(text))).join('\u0000')).slice(0, 12);
  return {
    harness: await version('package.json'),
    // the runtime is what app code is written against: its contract and the sheet the workers read
    runtime: await mark('template/runtime/contract.ts', 'template/runtime/api-sheet.txt'),
    template: `${await version('template/package.json')}+${await mark('template/pnpm-lock.yaml')}`,
    node: process.versions.node,
  };
}
