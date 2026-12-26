import { expect, it } from 'vitest';
import { loadPart } from '../../../src/cli/load.ts';

it('a missing part of the harness is one plain sentence, other errors stay as they are', async () => {
  const missing = Object.assign(new Error("Cannot find module '/x/gate/index.ts' imported from /x/a.ts"), { code: 'ERR_MODULE_NOT_FOUND', url: 'file:///x/gate/index.ts' });
  await expect(loadPart('compose', () => Promise.reject(missing))).rejects.toThrow(/not complete: .*gate\/index\.ts is missing/);
  await expect(loadPart('compose', () => Promise.reject(new Error('locked')))).rejects.toThrow('locked');
});
