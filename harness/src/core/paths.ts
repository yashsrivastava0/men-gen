import { join, posix, resolve } from 'node:path';
import type { BuildPaths } from '../contracts/index.ts';
import { HarnessError } from './errors.ts';

/** The harness folder itself: config/, skills/ and template/ live here. */
export const HARNESS_ROOT = resolve(import.meta.dirname, '../..');

export function buildPaths(buildsDir: string, app: string, harnessRoot = HARNESS_ROOT): BuildPaths {
  const root = join(buildsDir, app);
  const at = (name: string) => join(root, name);
  return {
    root, live: at('live'), inputs: at('inputs'), work: at('work'), staging: at('staging'), trial: at('trial'),
    data: at('data'), state: at('state'), logs: at('logs'), shots: at('shots'), preview: at('preview'),
    libraries: join(harnessRoot, 'template', 'node_modules'), template: join(harnessRoot, 'template'),
  };
}

/** A path inside the app, as every record stores it: forward slashes, no way out, one Unicode form. */
export function appPath(path: string): string {
  const clean = posix.normalize(path.replaceAll('\\', '/').normalize('NFC')).replace(/^\.\//, '');
  if (clean.startsWith('/') || clean === '..' || clean.startsWith('../')) {
    throw new HarnessError('outside_lease', `The path ${path} leaves the app folder.`);
  }
  return clean;
}

/** For comparing: the Mac disk ignores case. */
export function samePathKey(path: string): string {
  return appPath(path).toLowerCase();
}

/** Does `folderOrFile` (folders end with "/") contain `path`? */
export function contains(folderOrFile: string, path: string): boolean {
  const outer = samePathKey(folderOrFile);
  const inner = samePathKey(path);
  return outer.endsWith('/') ? `${inner.replace(/\/$/, '')}/`.startsWith(outer) : inner === outer;
}
