/** Reads a .env file: KEY=value, quotes, comments. Values stay in memory and are hidden from every log. */
import { readFileSync } from 'node:fs';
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

/** The real environment wins over the file; an empty value counts as not set. */
export function readEnv(file: string | undefined, env: Env): Env {
  let fromFile: Env = {};
  if (file) {
    try {
      fromFile = parseEnv(readFileSync(file, 'utf8'));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  const all = { ...fromFile };
  for (const [name, value] of Object.entries(env)) if (value) all[name] = value;
  for (const [name, value] of Object.entries(all)) if (LOOKS_SECRET.test(name)) rememberSecret(value);
  return all;
}
