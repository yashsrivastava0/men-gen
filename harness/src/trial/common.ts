/** What every file of the trials shares: the arguments of the factory and the cleaning of text that a model reads. */
import { basename, dirname, join } from 'node:path';
import type {
  AppModel, BuildPaths, CheckService, Clock, HarnessConfig, Problem, Processes, ScreenModel, StartingState, StateStore, Workspace,
} from './types.ts';
import { exists, redact } from '../core/index.ts';

export interface TrialDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  state: Pick<StateStore, 'emit' | 'log' | 'build' | 'saveFault'>;
  processes: Processes;
  workspace: Pick<Workspace, 'linkLibraries'>;
  checks: Pick<CheckService, 'typedSpec'>;
  /** is this the stand-in of a screen nobody has built yet? Left out: every screen counts as built */
  isStub?: (source: string) => boolean;
  clock: Clock;
}

const COLOURS = /\u001b\[[0-9;?]*[A-Za-z]/g;

/** No colour codes, no absolute paths, no ports, no secrets (design 5.3, rule 4). */
export function clean(text: string, ...folders: string[]): string {
  let out = text.replace(COLOURS, '');
  for (const folder of folders.filter(Boolean).sort((a, b) => b.length - a.length)) {
    out = out.split(`file://${folder}/`).join('').split(`${folder}/`).join('').split(folder).join('.');
  }
  out = out.replace(/https?:\/\/(?:127\.0\.0\.1|localhost):\d+/g, '').replace(/\/(?:Users|home|private|var)\/[^\s:'")]*\/(node_modules\/)/g, '$1');
  return redact(out);
}

export function problem(check: string, message: string, more: Partial<Problem> = {}): Problem {
  return { check, file: null, line: null, symbol: null, message, ...more };
}

/** `testsDir` is the tests folder itself or the app folder that holds it. */
export async function testsRoot(testsDir: string): Promise<string> {
  if (basename(testsDir) !== 'tests' && (await exists(join(testsDir, 'tests')))) return join(testsDir, 'tests');
  return testsDir;
}

/** The app the tests stand in: they import its files and its libraries, so a boxed runner needs all of it. */
export const appOfTests = (root: string): string => (basename(root) === 'tests' ? dirname(root) : root);

export const short = (text: string, max = 300) => (text.length > max ? `${text.slice(0, max)} …` : text);

export type { AppModel, ScreenModel, StartingState };
