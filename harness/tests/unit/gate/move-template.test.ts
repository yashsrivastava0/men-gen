/** `resume --move-over` takes the newer template's own files into the published app, or nothing (design 4.14). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createGate, type GateDeps } from '../../../src/gate/index.ts';
import { git, put, world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git: slow when the machine is busy

const OLD: Record<string, string> = {
  'package.json': 'p1', 'runtime/contract.ts': 'contract 1', 'runtime/gone.ts': 'gone', 'frontend/base/index.ts': 'base 1',
  'frontend/theme/cx.ts': 'cx 1', 'global.css': 'css of the template', 'node_modules/lib/index.js': 'never copied',
};

let w: World;
beforeEach(async () => {
  w = await world();
  // the app as the old template left it, with what code and the workers made since
  for (const [path, text] of Object.entries(OLD)) {
    await put(w.paths.template, path, text);
    if (!path.startsWith('node_modules/')) await put(w.paths.live, path, path === 'global.css' ? 'css of the app' : text);
  }
  await put(w.paths.live, 'frontend/screens/SCR-1/Screen.tsx', 'the screen of the app');
  await git(w.paths.live, 'add', '-A');
  await git(w.paths.live, 'commit', '-qm', 'the empty app');
  await git(w.paths.live, 'tag', 'skeleton');
});
afterEach(async () => { await w.clean(); });

/** today's template: changed, added and removed files */
async function newer(cx = 'cx 2'): Promise<void> {
  for (const [path, text] of Object.entries({ 'package.json': 'p2', 'runtime/contract.ts': 'contract 2', 'runtime/added.ts': 'added', 'frontend/base/index.ts': 'base 2', 'frontend/theme/cx.ts': cx, 'global.css': 'other css' })) {
    await put(w.paths.template, path, text);
  }
  await rm(join(w.paths.template, 'runtime/gone.ts'));
}
const commits = async (): Promise<number> => Number(await git(w.paths.live, 'rev-list', '--count', 'HEAD'));
const appChanges = async (path: string, text: string): Promise<void> => {
  await put(w.paths.live, path, text);
  await git(w.paths.live, 'commit', '-qam', 'by a worker');
};

describe('moving a built app to the newer template', () => {
  test('the template files arrive as one commit; the app, its data and what code wrote stay', async () => {
    await newer();
    const before = await commits();
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true });
    expect(await commits()).toBe(before + 1);
    for (const [path, text] of Object.entries({ 'package.json': 'p2', 'runtime/contract.ts': 'contract 2', 'runtime/added.ts': 'added', 'frontend/base/index.ts': 'base 2', 'frontend/theme/cx.ts': 'cx 2', 'global.css': 'css of the app', 'frontend/screens/SCR-1/Screen.tsx': 'the screen of the app' })) {
      expect([path, await w.live(path)]).toEqual([path, text]);
    }
    await expect(w.live('runtime/gone.ts')).rejects.toThrow();
    expect(await git(w.paths.live, 'ls-files', 'node_modules')).toBe('');
    expect(w.mem.pubs.at(-1)).toMatchObject({ state: 'recorded', commit: await w.head(), why: 'move over' });
    // a second time there is nothing to do
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true, nothing: true });
    expect(await commits()).toBe(before + 1);
    // and a later template moves on from what this move gave
    await put(w.paths.template, 'frontend/theme/cx.ts', 'cx 3');
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true });
    expect(await w.live('frontend/theme/cx.ts')).toBe('cx 3');
  });

  test('what code writes comes from the newer generators, also when no template file changed', async () => {
    Object.assign(w.deps.generators, {
      verify: async () => ({ same: false, different: ['app/__kit.tsx'] }),
      generate: async (_model: unknown, dir: string) => { await put(dir, 'app/__kit.tsx', 'the newer gallery'); return { files: {} }; },
    });
    expect(await w.gate.moveTemplate()).toEqual({ ok: true, say: '' });
    expect(await w.live('app/__kit.tsx')).toBe('the newer gallery');
  });

  test('the libraries the owner added are told again after the template gave its own sheet, and an app can get one this way', async () => {
    await put(w.paths.template, 'runtime/api-sheet.txt', 'THE RUNTIME');
    w.deps.config.settings.libraries = { 'fuse.js': { version: '7.1.0', use: 'search' } };
    w.deps.generators.addLibraries = async (dir) => { await put(dir, 'runtime/api-sheet.txt', 'THE RUNTIME and fuse.js'); return null; };
    expect(await w.gate.moveTemplate()).toEqual({ ok: true, say: '' });
    expect(await w.live('runtime/api-sheet.txt')).toBe('THE RUNTIME and fuse.js');
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true, nothing: true });
    w.deps.generators.addLibraries = async () => 'The library fuse.js 7.1.0 of your settings is not installed.';
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: false, say: expect.stringContaining('not installed') });
  });

  test('a file the app changed stays when the template did not change it', async () => {
    await appChanges('frontend/theme/cx.ts', 'cx of the app');
    await newer('cx 1');
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true });
    expect([await w.live('frontend/theme/cx.ts'), await w.live('runtime/contract.ts')]).toEqual(['cx of the app', 'contract 2']);
  });

  test('a file both changed: nothing is taken over, and it is named', async () => {
    await appChanges('frontend/theme/cx.ts', 'cx of the app');
    await newer();
    const head = await w.head();
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: false, say: expect.stringContaining('frontend/theme/cx.ts') });
    expect(await w.head()).toBe(head);
  });

  test('going back to a version from before the move keeps the newer template files, and brings back the old generated tests', async () => {
    const record = async (app_version: string) => w.mem.pubs.push({ id: `pub_${app_version}`, state: 'recorded', tasks: [], commit: await w.head(), previous_commit: await w.head(), revision: null, app_version, at: '' });
    await put(w.paths.live, 'tests/generated/kit/a.test.tsx', 'the test of v1');
    await git(w.paths.live, 'add', '-A');
    await git(w.paths.live, 'commit', '-qm', 'generated by code');
    await record('v1');
    await put(w.paths.live, 'tests/generated/kit/a.test.tsx', 'the test of v2');
    await appChanges('frontend/screens/SCR-1/Screen.tsx', 'the screen, changed');
    await record('v2');
    w.mem.build.app_version = 'v2';
    await newer();
    expect(await w.gate.moveTemplate()).toMatchObject({ ok: true });
    await w.gate.restore('v1', 'keep');
    expect([await w.live('frontend/screens/SCR-1/Screen.tsx'), await w.live('runtime/contract.ts'), await w.live('package.json')]).toEqual(['the screen of the app', 'contract 2', 'p2']);
    expect(await w.live('tests/generated/kit/a.test.tsx')).toBe('the test of v1');
  });

  test('an app that no longer passes its checks with the newer files is left as it was', async () => {
    await newer();
    const wrong = { check: 'TS1', file: 'x.ts', line: null, symbol: null, message: 'the types do not fit' };
    const whole = async (dir: string) => ({ verdict: 'pass', steps: [{ name: 'types', verdict: 'pass', problems: dir === w.paths.staging ? [wrong] : [], ms: 1 }], text: '' });
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, whole } as unknown as GateDeps['checks'] });
    const head = await w.head();
    expect(await gate.moveTemplate()).toMatchObject({ ok: false, say: expect.stringContaining('the types do not fit') });
    expect(await w.head()).toBe(head);
  });
});
