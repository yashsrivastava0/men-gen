// What the harness runs before it switches an app to the database (design 3.9): the store rules on both stores, and the
// app's own call tests with the app server on the database. Run from the app folder; not part of `tests/`.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import app from '../../../../vitest.config';

const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const wrapper = at('./calls-on-pg.ts');
const calls = realpathSync(at('../../../testing/calls.ts'));

export default defineConfig({
  ...app,
  root: at('../../../../'),
  plugins: [{
    /** every import of the call helpers gets the one that starts the server on the database */
    name: 'calls-on-the-database',
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (!importer || importer === wrapper || !source.endsWith('/calls')) return null;
      const found = await this.resolve(source, importer, { ...options, skipSelf: true });
      return found && realpathSync(found.id) === calls ? wrapper : null;
    },
  }],
  test: {
    ...app.test,
    include: ['runtime/server/store/proofs/*.proof.ts', 'tests/calls/**/*.test.ts'],
    passWithNoTests: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
