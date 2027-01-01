import { defineConfig } from 'vitest/config';
import { isSmallMachine } from './src/core/machine.ts';

const setupFiles = ['tests/build-slots.setup.ts'];

export default defineConfig({
  test: {
    // a worker holds 0.6 GB and more; one for each core took 5.3 GB and, beside another session's run, the whole computer
    ...(isSmallMachine() ? { maxWorkers: 3 } : {}),
    globalSetup: ['tests/one-at-a-time.setup.ts'],
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], testTimeout: 15_000, setupFiles } },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.test.ts'],
          testTimeout: 600_000,
          hookTimeout: 600_000,
          fileParallelism: false,
          setupFiles,
        },
      },
    ],
  },
});
