// Tests that need no screen: rules, calls and the generated rule tests. They run in Node.
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@rules$/, replacement: at('./shared/rules/index') },
      { find: /^@server$/, replacement: at('./runtime/server/index') },
      { find: /^@demo$/, replacement: at('./shared/demo/index') },
      { find: /^@generated\/(.*)$/, replacement: at('./shared/generated/$1') },
    ],
  },
  test: {
    environment: 'node',
    include: ['tests/rules/**/*.test.ts', 'tests/calls/**/*.test.ts', 'tests/generated/rules/**/*.test.ts'],
    setupFiles: [at('./runtime/testing/vitest-setup.ts')],
    passWithNoTests: true,
    // Tests of model-written code run sandboxed: the libraries folder may be read, not written. A cache kept there by one
    // run that could write would then stop every later run.
    fsModuleCache: false,
    maxWorkers: 2,
    testTimeout: 15_000,
  },
});
