/** A computer where everything is there, and the settings intake reads. Each test changes only what it is about. */
import type { HarnessConfig } from '../../../src/contracts/index.ts';
import type { Machine } from '../../../src/intake/index.ts';

export const machine: Machine = {
  node: () => '24.4.0', git: async () => 'git version 2', freeDiskGb: async () => 100, hasPath: async () => true,
  chromium: async () => '/browser', portFree: async () => true, sandbox: async () => '',
  freeMemoryGb: async () => 16, lockHeld: async () => false, buildTemplate: async () => ({ ran: true, ok: true, said: [] }),
};

const costs = Object.fromEntries(['art-director', 'rules', 'calls', 'data', 'kit', 'example', 'screen', 'test-writer', 'reviewer'].map((r) => [r, 1_000_000]));
export const config = {
  live: false, models: {}, keys: {},
  settings: {
    intake: { screens_max: 60, file_max: 20_000_000, ready_ttl: 3600, allow_unverified_hash: false }, disk: { free_min_gb: 5 },
    preview: { port: 5290 }, workers: { max: 6 }, budget: { build: 60_000_000 }, task: { cost_max: costs }, pictures: { max: 12, max_side_px: 1568 },
  },
} as unknown as HarnessConfig;
