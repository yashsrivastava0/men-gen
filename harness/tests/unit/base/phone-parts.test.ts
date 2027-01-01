/**
 * What only the phone build does: the template's own Jest runs the files of `phone/` as on an iPhone, with the native
 * side of each library faked. It proves what is asked of a library, not that a phone does it.
 */
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const TEMPLATE = join(import.meta.dirname, '../../../template');
const jest = (file: string) => new Promise<{ code: number; said: string }>((done) => {
  const args = [
    join(TEMPLATE, 'node_modules/jest/bin/jest.js'), '--rootDir', TEMPLATE, '--roots', join(import.meta.dirname, 'phone'),
    '--testMatch', `**/${file}`, '--modulePaths', join(TEMPLATE, 'node_modules'), '--ci',
  ];
  execFile(process.execPath, args, { cwd: TEMPLATE, timeout: 150_000, maxBuffer: 4_000_000 }, (error, out, err) => done({ code: error ? 1 : 0, said: `${out}\n${err}`.slice(-6000) }));
});

describe('the phone build', () => {
  it.each([
    ['sheets are TrueSheet and short messages are sonner-native', 'overlays.jest.tsx'],
    ['calendar, biometrics and keep-awake answer from their libraries', 'abilities.jest.tsx'],
    ['the server address comes by the link of the QR code', 'server-address.jest.tsx'],
    ['a stored sound is played by the phone\'s own audio library', 'sounds.jest.tsx'],
    ['charts and the map draw, and fall back to plain forms', 'charts.jest.tsx'],
    ['the controls answer touches and say what they are', 'controls.jest.tsx'],
  ])('%s', async (_what, file) => {
    const { code, said } = await jest(file);
    expect(code, said).toBe(0);
  }, 180_000);
});
