/** Reads a .env file: KEY=value, quotes, comments. Values stay in memory and are hidden from every log. */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { rememberSecret } from '../core/index.ts';

export type Env = Record<string, string | undefined>;
const LOOKS_SECRET = /KEY|TOKEN|SECRET|PASSWORD/;

export function parseEnv(text: string): Env {
  const found: Env = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    const raw = match[2]!;
    const quoted = /^(["'])(.*?)\1\s*(?:#.*)?$/.exec(raw);
    found[match[1]!] = quoted ? quoted[2]! : raw.replace(/(?:^|\s+)#.*$/, '').trim();
  }
  return found;
}

/**
 * Settings and keys stand in the one `.env` at the top of the repository, like those of every other engine. A git worktree
 * has none of its own: the main checkout's is read. A `harness/.env` from before is still read, and wins.
 */
export function envFiles(harness: string): string[] {
  const repo = dirname(harness);
  const main = mainCheckout(repo);
  return [join(harness, '.env'), join(repo, '.env'), ...(main === repo ? [] : [join(main, '.env')])];
}

/** The repository's main checkout: `repo` itself, or where a git worktree came from. */
export function mainCheckout(repo: string): string {
  try {
    // in a worktree `.git` is a file that points into the main checkout's `.git/worktrees/`
    const main = /^gitdir:\s*(.+?)[/\\]\.git[/\\]worktrees[/\\][^/\\]+\s*$/.exec(readFileSync(join(repo, '.git'), 'utf8'));
    if (main) return main[1]!;
  } catch {
    // `.git` is a folder, or there is none: not a worktree
  }
  return repo;
}

/** Where the spend of all builds is added up: `HARNESS_SPEND_FILE`, else the main checkout's data folder. */
export function spendFile(harness: string, env: Env): string {
  return env['HARNESS_SPEND_FILE'] || join(mainCheckout(dirname(harness)), 'data', 'harness', 'spend.jsonl');
}

function fileValues(file: string): Env {
  try {
    return parseEnv(readFileSync(file, 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return {};
  }
}

/** The real environment wins over the files, an earlier file over a later one; an empty value counts as not set. */
export function readEnv(files: string | string[] | undefined, env: Env): Env {
  const all: Env = {};
  for (const file of [files ?? []].flat().reverse()) {
    for (const [name, value] of Object.entries(fileValues(file))) if (value) all[name] = value;
  }
  for (const [name, value] of Object.entries(env)) if (value) all[name] = value;
  for (const [name, value] of Object.entries(all)) if (LOOKS_SECRET.test(name)) rememberSecret(value);
  return all;
}
