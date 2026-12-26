/** Finds and reads a starting state by name: tests/<SCR>/states/<name>.json (design 7.8). */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import type { StartingState } from '../contract';

/** The app folder is the first one above the test file that holds `tests`. */
export function appFolder(testFile: string): string {
  let folder = dirname(resolve(testFile));
  while (dirname(folder) !== folder) {
    if (existsSync(join(folder, 'tests')) && existsSync(join(folder, 'runtime'))) return folder;
    folder = dirname(folder);
  }
  return process.cwd();
}

export function readState(state: string | StartingState, testFile: string): StartingState {
  if (typeof state !== 'string') return state;
  const tests = join(appFolder(testFile), 'tests');
  const cut = state.lastIndexOf('/');
  const file = cut < 0
    ? join(dirname(resolve(testFile)), 'states', `${state}.json`)
    : join(tests, state.slice(0, cut), 'states', `${state.slice(cut + 1)}.json`);
  if (relative(tests, file).startsWith(`..${sep}`)) throw new Error(`error bad_state_name: "${state}" leaves the tests folder. Use <screen ID>/<state name>.`);
  if (!existsSync(file)) throw new Error(`error no_state: "${state}" is not there. Write ${relative(dirname(tests), file)} or correct the name.`);
  const read = JSON.parse(readFileSync(file, 'utf8')) as StartingState;
  if (!read.base) throw new Error(`error bad_state: "${state}" has no "base". Use typical, full, broken or empty.`);
  return read;
}
