/**
 * Positions in the built web bundle, as a browser names them, turned into the app's own file and line, by the maps the
 * export wrote beside its scripts. Node only: the app server and the test runner use it. Without a map the text stays.
 */
import { existsSync, readFileSync } from 'node:fs';
import { SourceMap } from 'node:module';
import { join, normalize, sep } from 'node:path';

export interface Mapped { stack: string; file: string; line: number }

const POSITION = /(https?:\/\/[^\s()]+?\.js)(?:\?[^\s():]*)?:(\d+):(\d+)/g;
const maps = new Map<string, SourceMap | null>();

function mapOf(web: string, address: string): SourceMap | null {
  let path: string;
  try { path = normalize(join(web, decodeURIComponent(new URL(address).pathname))) + '.map'; } catch { return null; }
  if (!path.startsWith(normalize(web) + sep)) return null;
  let map = maps.get(path);
  if (map === undefined) {
    map = existsSync(path) ? new SourceMap(JSON.parse(readFileSync(path, 'utf8'))) : null;
    maps.set(path, map);
  }
  return map;
}

/** `file` and `line` are of the first frame in the app's own screens, parts and rules, else the first outside a library. */
export function sourceStack(stack: string, web: string): Mapped {
  const frames: { file: string; line: number }[] = [];
  const out = stack.replace(POSITION, (whole, address: string, line: string, column: string) => {
    const at = mapOf(web, address)?.findEntry(Number(line) - 1, Number(column) - 1) as { originalSource?: string; originalLine?: number; originalColumn?: number } | undefined;
    if (!at?.originalSource) return whole;
    const inLibrary = at.originalSource.indexOf('node_modules/');
    const file = inLibrary >= 0 ? at.originalSource.slice(inLibrary) : at.originalSource.replace(/^\//, '');
    frames.push({ file, line: at.originalLine! + 1 });
    return `${file}:${at.originalLine! + 1}:${at.originalColumn! + 1}`;
  });
  const best = frames.find((f) => /^(frontend|shared)\//.test(f.file)) ?? frames.find((f) => !f.file.startsWith('node_modules/'));
  return { stack: out, file: best?.file ?? '', line: best?.line ?? 0 };
}
