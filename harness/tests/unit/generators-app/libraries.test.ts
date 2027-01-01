/** A library added by settings: pinned into the app, allowed by its lint, told to workers (M1). */
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { settingsSchema } from '../../../src/config/schema.ts';
import { addLibraries } from '../../../src/generators/app/libraries.ts';

const TEMPLATE = join(import.meta.dirname, '../../../template');

async function app(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'libraries-'));
  for (const [path, body] of [['package.json', '{"dependencies":{"zod":"4.6.7"}}'], ['runtime/api-sheet.txt', 'THE RUNTIME\n'], ['tsconfig.json', '{"compilerOptions":{"jsx":"react-jsx"},"include":["frontend/**/*.tsx"]}'],
    ['frontend/screens/SCR-001/Screen.tsx', "import * as Print from 'expo-print';\nexport default function Screen() { return Print ? null : null; }\n"]] as const) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), body);
  }
  await mkdir(join(dir, 'shared'), { recursive: true });
  await copyFile(join(TEMPLATE, 'eslint.config.js'), join(dir, 'eslint.config.js'));
  await symlink(join(TEMPLATE, 'node_modules'), join(dir, 'node_modules'));
  return dir;
}

const lint = (dir: string) => new Promise<string>((done) => {
  execFile(process.execPath, [join(TEMPLATE, 'node_modules/eslint/bin/eslint.js'), 'frontend/screens/SCR-001/Screen.tsx'], { cwd: dir, timeout: 120_000 }, (_error, out, err) => done(`${out}${err}`));
});

describe('libraries by settings', () => {
  it('takes only an exact version', () => {
    const one = (version: string) => (settingsSchema as unknown as { shape: Record<string, { safeParse(v: unknown): { success: boolean } }> }).shape['libraries']!.safeParse({ 'date-fns': { version, use: 'dates' } }).success;
    expect([one('4.1.0'), one('^4.1.0'), one('latest')]).toEqual([true, false, false]);
  });

  it('stops at a library that is not installed at that version, and says the command', async () => {
    const dir = await app();
    expect(await addLibraries(dir, { 'left-pad-not-here': { version: '1.0.0', use: 'padding' } })).toContain('pnpm add --save-exact left-pad-not-here@1.0.0');
    expect(await addLibraries(dir, { zod: { version: '0.0.1', use: 'x' } })).toContain('installed as');
    expect(await addLibraries(dir, undefined)).toBeNull();
    expect(await readFile(join(dir, 'runtime/api-sheet.txt'), 'utf8')).toBe('THE RUNTIME\n');
  });

  it('pins it into the app, lets a screen import it, and tells workers what it is for', async () => {
    const dir = await app();
    expect(await lint(dir)).toContain('HR-03');
    const version = (JSON.parse(await readFile(join(TEMPLATE, 'node_modules/expo-asset/package.json'), 'utf8')) as { version: string }).version;
    expect(await addLibraries(dir, { 'expo-asset': { version, use: 'reading a bundled file' } })).toBeNull();
    // the same for a module an Expo rule names: only a listed one passes
    await writeFile(join(dir, 'frontend/screens/SCR-001/Screen.tsx'), "import * as Asset from 'expo-asset';\nexport default function Screen() { return Asset ? null : null; }\n");
    expect(await lint(dir)).not.toContain('HR-03');
    expect((JSON.parse(await readFile(join(dir, 'package.json'), 'utf8')) as { dependencies: object }).dependencies).toMatchObject({ zod: '4.6.7', 'expo-asset': version });
    await addLibraries(dir, { 'expo-asset': { version, use: 'reading a bundled file' } }); // again, after a move to a newer template
    expect((await readFile(join(dir, 'runtime/api-sheet.txt'), 'utf8')).match(/LIBRARIES THE OWNER ADDED/g)).toHaveLength(1);
    expect(await readFile(join(dir, 'runtime/api-sheet.txt'), 'utf8')).toContain(`- expo-asset ${version}: reading a bundled file`);
  }, 250_000);
});
