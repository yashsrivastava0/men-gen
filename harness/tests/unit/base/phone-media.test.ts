/**
 * Pictures, picked files and effect parts as the phone build runs them: the template's own Jest, as on an iPhone, with
 * the native side of each library faked. It proves what is asked of a library, not that a phone does it.
 */
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const TEMPLATE = join(import.meta.dirname, '../../../template');
// the template has no generated files: the test that loads the wired runtime gets small stand-ins
const STUBS = join(import.meta.dirname, 'phone/stubs');
const mapper = {
  ...(createRequire(import.meta.url)(join(TEMPLATE, 'jest.config.js')) as { moduleNameMapper: Record<string, string> }).moduleNameMapper,
  '^@generated/(.*)$': `${STUBS}/$1.js`,
  '^\\.\\./\\.\\./shared/rules/state-keep$': `${STUBS}/state-keep.js`,
};
const jest = (file: string) => new Promise<{ code: number; said: string }>((done) => {
  const args = [
    join(TEMPLATE, 'node_modules/jest/bin/jest.js'), '--rootDir', TEMPLATE, '--roots', join(import.meta.dirname, 'phone'),
    '--testMatch', `**/${file}`, '--modulePaths', join(TEMPLATE, 'node_modules'), '--moduleNameMapper', JSON.stringify(mapper), '--ci',
  ];
  execFile(process.execPath, args, { cwd: TEMPLATE, timeout: 150_000, maxBuffer: 4_000_000 }, (error, out, err) => done({ code: error ? 1 : 0, said: `${out}\n${err}`.slice(-6000) }));
});

describe('media on a phone', () => {
  it.each([
    ['a stored picture is asked of the app server', 'pictures.jest.tsx'],
    ['a picked photo travels with the call as its bytes', 'picked-file.jest.tsx'],
    ['effect parts draw, or show their plain form', 'effects.jest.tsx'],
    ['a slow phone starts with the plain effects', 'slow-phone.jest.tsx'],
  ])('%s', async (_what, file) => {
    const { code, said } = await jest(file);
    expect(code, said).toBe(0);
  }, 180_000);
});
