/** The bar of the main places on the phone build: the template's own Jest runs `phone/main-bar.jest.tsx`. No phone is used. */
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const TEMPLATE = join(import.meta.dirname, '../../../template');
const mapper = {
  ...(createRequire(import.meta.url)(join(TEMPLATE, 'jest.config.js')) as { moduleNameMapper: Record<string, string> }).moduleNameMapper,
  '^@kit$': join(import.meta.dirname, 'phone/stubs/kit.js'),
};

it('the shell always draws tabs, and takes the app\'s own bar only when it draws the places', async () => {
  const args = [
    join(TEMPLATE, 'node_modules/jest/bin/jest.js'), '--rootDir', TEMPLATE, '--roots', join(import.meta.dirname, 'phone'),
    '--testMatch', '**/main-bar.jest.tsx', '--modulePaths', join(TEMPLATE, 'node_modules'), '--moduleNameMapper', JSON.stringify(mapper), '--ci',
  ];
  const { code, said } = await new Promise<{ code: number; said: string }>((done) => {
    execFile(process.execPath, args, { cwd: TEMPLATE, timeout: 150_000, maxBuffer: 4_000_000 }, (error, out, err) => done({ code: error ? 1 : 0, said: `${out}\n${err}`.slice(-6000) }));
  });
  expect(code, said).toBe(0);
}, 180_000);
