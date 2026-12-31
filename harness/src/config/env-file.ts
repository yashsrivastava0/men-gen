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
 * The files the harness reads, the first one winning: its own `.env`, then the repository's, so keys kept at the top of
 * the repository are found. A git worktree has no `.env` of its own: the main checkout's is read.
 */
export function envFiles(harness: string): string[] {
  const repo = dirname(harness);
  const files = [join(harness, '.env'), join(repo, '.env')];
  try {
    // in a worktree `.git` is a file that points into the main checkout's `.git/worktrees/`
    const main = /^gitdir:\s*(.+?)[/\\]\.git[/\\]worktrees[/\\][^/\\]+\s*$/.exec(readFileSync(join(repo, '.git'), 'utf8'));
    if (main) files.push(join(main[1]!, '.env'));
  } catch {
    // `.git` is a folder, or there is none: not a worktree
  }
  return files;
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
