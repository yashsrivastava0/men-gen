/** A small state and config for the tests of models and runner. No disk, no network. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import type { CallIdentity, HarnessConfig, LedgerLine, StateStore, TaskRecord } from '../../../src/contracts/index.ts';
import { FakeClock, HARNESS_ROOT } from '../../../src/core/index.ts';

export function testConfig(change: (c: HarnessConfig) => void = () => undefined): HarnessConfig {
  const read = (name: string): string => readFileSync(join(HARNESS_ROOT, 'config', name), 'utf8');
  const settings = parse(read('settings.yaml'), { merge: true }) as HarnessConfig['settings'];
  const models = parse(read('models.yaml'), { merge: true }) as HarnessConfig['models'];
  for (const [id, record] of Object.entries(models)) record.id = id;
  const config: HarnessConfig = { settings, models, live: false, keys: { anthropic: true, openai: true, google: false, pexels: false } };
  change(config);
  return config;
}

export function fakeState(): { state: StateStore; lines: LedgerLine[]; logs: Record<string, unknown>[]; rows: Map<string, unknown[]>; tasks: TaskRecord[] } {
  const lines: LedgerLine[] = [];
  const logs: Record<string, unknown>[] = [];
  const rows = new Map<string, unknown[]>();
  const tasks: TaskRecord[] = [];
  const state = {
    ledger: {
      add: async (l: LedgerLine) => void lines.push(l),
      spent: (by: { task?: string; phase?: string; job?: string } = {}) => lines
        .filter((l) => (!by.task || l.task === by.task) && (!by.phase || l.phase === by.phase) && (!by.job || l.job === by.job))
        .reduce((sum, l) => sum + l.cost_micro_usd, 0),
    },
    log: (l: Record<string, unknown>) => void logs.push(l),
    emit: () => undefined,
    tasks: () => tasks,
    hasBuild: () => false,
    transcript: (id: string) => ({
      append: async (row: unknown) => {
        const list = rows.get(id) ?? [];
        rows.set(id, list);
        list.push(structuredClone(row));
      },
      read: async () => rows.get(id) ?? [],
    }),
  } as unknown as StateStore;
  return { state, lines, logs, rows, tasks };
}

export const who = (change: Partial<CallIdentity> = {}): CallIdentity => ({ build: 'bld_1', phase: '4', job: 'screen', role: 'screen', task: 'tsk_1', conversation: 'cnv_1', group: 'G1', priority: 2, ...change });

/** Moves the clock in small steps, as real time does, until the promise settles. */
export async function until<T>(clock: FakeClock, promise: Promise<T>, stepMs = 1000, steps = 4000): Promise<T> {
  let done = false;
  promise.then(() => (done = true), () => (done = true));
  for (let i = 0; i < steps && !done; i += 1) {
    for (let k = 0; k < 4 && !done; k += 1) await new Promise((r) => setImmediate(r));
    if (!done) await clock.advance(stepMs);
  }
  if (!done) throw new Error('the promise did not settle');
  return promise;
}
