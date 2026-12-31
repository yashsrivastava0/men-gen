/** Reads what a build saved, without opening it: safe while the same build is running. Used by `trace` and `eval`. */
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BuildLogLine, BuildRecord, FaultRecord, Finding, LedgerLine, TaskRecord, VerificationRecord } from '../contracts/index.ts';

async function text(file: string): Promise<string | null> {
  try {
    return await readFile(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

/** One object a line. A line that is still being written is left out. */
export async function lines<T>(file: string): Promise<T[]> {
  const rows: T[] = [];
  for (const line of ((await text(file)) ?? '').split('\n')) {
    if (!line.trim()) continue;
    try {
      rows.push(JSON.parse(line) as T);
    } catch {
      // half a line at the end of a running build
    }
  }
  return rows;
}

async function json<T>(file: string): Promise<T | null> {
  const found = await text(file);
  return found === null ? null : (JSON.parse(found) as T);
}

async function folder<T>(dir: string): Promise<T[]> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }
  const found = await Promise.all(names.filter((n) => n.endsWith('.json')).sort().map((n) => json<T>(join(dir, n))));
  return found.filter((x) => x !== null) as T[];
}

export interface Saved {
  root: string;
  build: BuildRecord | null;
  tasks: TaskRecord[]; // oldest first
  ledger: LedgerLine[];
  log: BuildLogLine[];
  faults: FaultRecord[];
  findings: Finding[];
  verifications: VerificationRecord[];
  screens: { id: string; title: string }[];
}

export async function readSaved(root: string): Promise<Saved> {
  const state = join(root, 'state');
  const model = await folder<{ id: string; title: string }>(join(root, 'live', 'shared', 'model', 'screens'));
  return {
    root,
    build: await json<BuildRecord>(join(state, 'build.json')),
    tasks: (await folder<TaskRecord>(join(state, 'tasks'))).sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)),
    ledger: await lines<LedgerLine>(join(state, 'ledger.jsonl')),
    log: await lines<BuildLogLine>(join(root, 'logs', 'build.jsonl')),
    faults: await folder<FaultRecord>(join(state, 'faults')),
    findings: (await json<Finding[]>(join(state, 'findings.json'))) ?? [],
    verifications: await lines<VerificationRecord>(join(state, 'verification.jsonl')),
    screens: model.map((s) => ({ id: s.id, title: s.title })).sort((a, b) => a.id.localeCompare(b.id)),
  };
}

/** What was spent, added up by the named fields of a ledger line. Money in micro-dollars. */
export function spendBy<K extends keyof LedgerLine>(ledger: LedgerLine[], fields: K[]): (Pick<LedgerLine, K> & { calls: number; failed: number; input: number; cache_read: number; cache_write: number; output: number; cost_micro_usd: number })[] {
  const sums = new Map<string, Pick<LedgerLine, K> & { calls: number; failed: number; input: number; cache_read: number; cache_write: number; output: number; cost_micro_usd: number }>();
  for (const line of ledger) {
    const key = fields.map((f) => String(line[f])).join('|');
    const sum = sums.get(key) ?? { ...(Object.fromEntries(fields.map((f) => [f, line[f]])) as Pick<LedgerLine, K>), calls: 0, failed: 0, input: 0, cache_read: 0, cache_write: 0, output: 0, cost_micro_usd: 0 };
    sum.calls += 1;
    if (!line.ok) sum.failed += 1;
    sum.input += line.input;
    sum.cache_read += line.cache_read;
    sum.cache_write += line.cache_write;
    sum.output += line.output;
    sum.cost_micro_usd += line.cost_micro_usd;
    sums.set(key, sum);
  }
  return [...sums.values()].sort((a, b) => b.cost_micro_usd - a.cost_micro_usd);
}
