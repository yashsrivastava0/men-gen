/** What the checks get from the outside, and the small names every file here shares. */
import type { AppModelStore, BuildPaths, Clock, Generators, HarnessConfig, Problem, Processes, StateStore } from '../contracts/index.ts';

export interface ChecksDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  clock: Clock;
  processes: Processes;
  state: StateStore;
  generators: Generators;
  models?: AppModelStore;
}

export type FileKind = 'screen' | 'kit' | 'theme' | 'call' | 'rule' | 'demo' | 'test' | 'other';

export function kindOf(path: string): FileKind {
  if (path.startsWith('frontend/screens/')) return 'screen';
  if (path.startsWith('frontend/kit/')) return 'kit';
  if (path.startsWith('frontend/theme/')) return 'theme';
  if (path.startsWith('shared/calls/')) return 'call';
  if (path.startsWith('shared/rules/')) return 'rule';
  if (path.startsWith('shared/demo/')) return 'demo';
  if (path.startsWith('tests/')) return 'test';
  return 'other';
}

export const screenOfPath = (path: string): string | null => /^(?:frontend\/screens|tests)\/([^/]+)\//.exec(path)?.[1] ?? null;
export const isCode = (path: string): boolean => /\.(ts|tsx|js|jsx)$/.test(path) && !path.endsWith('.d.ts');

/** Model records may be keyed by the full ID or by its last part; tests and messages always use the full one. */
export const fullId = (owner: string, key: string): string => (key.startsWith(`${owner}.`) || key === owner || /^[A-Z]{1,4}-[A-Z]?\d+/.test(key) ? key : `${owner}.${key}`);

export function problem(check: string, file: string | null, line: number | null, message: string, more: Partial<Problem> = {}): Problem {
  return { check, file, line, symbol: null, message, ...more };
}

/** File, line, check, text: the same problems always come in the same order. */
export function sortProblems(list: Problem[]): Problem[] {
  const key = (p: Problem) => [p.file ?? '', String(p.line ?? 0).padStart(7, '0'), p.check, p.message].join('\0');
  return [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}
