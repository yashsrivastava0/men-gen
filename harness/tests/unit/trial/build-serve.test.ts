import { cp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { parseBuildErrors } from '../../../src/trial/build-errors.ts';
import { facts, summarise, named } from '../../../src/trial/report.ts';
import { fixture } from './fixture.ts';

/** Every copy of an app is bundled in this one folder. */
const bench = (f: { paths: { root: string } }, file: string): string => join(f.paths.root, 'bundler/bench-1', file);

test('an unchanged app is not built again; a changed one is', { timeout: 45_000 }, async () => {
  const f = await fixture();
  const one = await f.trials.buildWeb(f.app);
  const two = await f.trials.buildWeb(f.app);
  expect(one.ok && two.ok && one.app.key === two.app.key).toBe(true);
  expect(await readFile(bench(f, '.out/expo-runs'), 'utf8')).toBe('x');
  await writeFile(join(f.app, 'other.ts'), 'export {};');
  await f.trials.buildWeb(f.app);
  expect(await readFile(bench(f, '.out/expo-runs'), 'utf8')).toBe('xx');
});

test('new calls and demo rows need no new bundle, and the app is known as another one', { timeout: 45_000 }, async () => {
  const f = await fixture();
  const one = await f.trials.buildWeb(f.app);
  await f.put(join(f.app, 'shared/calls/orders/place.ts'), 'export {};');
  const two = await f.trials.buildWeb(f.app);
  expect(await readFile(bench(f, '.out/expo-runs'), 'utf8')).toBe('x');
  expect(one.ok && two.ok && one.app.key !== two.app.key).toBe(true); // a tap session must start its server again
});

test('two folders with the same sources that ask at the same time share one export', { timeout: 45_000 }, async () => {
  const f = await fixture();
  const other = join(f.paths.trial, 'twin');
  await cp(f.app, other, { recursive: true, verbatimSymlinks: true });
  const [one, two] = await Promise.all([f.trials.buildWeb(f.app), f.trials.buildWeb(other)]);
  expect(one.ok && two.ok && one.app.key === two.app.key).toBe(true);
  expect(await readFile(bench(f, '.out/expo-runs'), 'utf8')).toBe('x');
  expect(await readFile(join(other, '.out/web/index.html'), 'utf8')).toBeTruthy();
});

test('every copy of an app, at any depth and in both modes, goes on with the same bundler cache', { timeout: 45_000 }, async () => {
  const f = await fixture();
  await f.put(join(f.app, 'switches.ts'), 'export const on = process.env.EXPO_PUBLIC_MDE_MODE;\n');
  const build = async (dir: string, change: string, mode: 'test' | 'preview' = 'test'): Promise<string> => {
    await cp(f.app, dir, { recursive: true, verbatimSymlinks: true }).catch(() => undefined);
    await writeFile(join(dir, 'other.ts'), change); // other sources, so no earlier export is copied
    expect((await f.trials.buildWeb(dir, { mode })).ok).toBe(true);
    return readFile(bench(f, '.out/cache-seen'), 'utf8');
  };
  await f.put(join(f.app, 'gone.ts'), 'export {};');
  expect(await build(f.app, 'export {};')).toBe('');
  await rm(join(f.app, 'gone.ts'));
  const twin = join(f.paths.trial, 'gate-shell/tsk_2/app');
  expect(await build(twin, 'export const a = 1;', 'preview')).toBe('plain routes');
  await expect(readFile(bench(f, 'gone.ts'))).rejects.toThrow(); // the bench holds this copy's files and no other's
  // the bundler writes the mode into what it keeps: a file that asks for it must not look the same in both
  expect(await readFile(bench(f, 'switches.ts'), 'utf8')).toMatch(/^export const on = .*;\n\n\/\/ bundled for: preview\n$/);
  expect(await readFile(join(twin, 'switches.ts'), 'utf8')).not.toContain('bundled for');
  // an app's name stands inside a cached file: after it changes, no earlier cache is used
  await f.put(join(twin, 'shared/model/app.json'), '{"app":{"name":"Renamed"}}');
  expect(await build(twin, 'export const a = 2;')).toBe('');
});

test('build errors name file and line, without the machine path', { timeout: 45_000 }, async () => {
  const f = await fixture();
  await writeFile(join(f.app, 'bad.txt'), '\u001b[31mSyntaxError: <APP>/frontend/screens/SCR-006/Screen.tsx: Unexpected token (12:4)\u001b[39m');
  const built = await f.trials.buildWeb(f.app);
  expect(built).toMatchObject({ ok: false, problems: [{ check: 'build', file: 'frontend/screens/SCR-006/Screen.tsx', line: 12, message: 'Unexpected token' }] });
  expect(parseBuildErrors('Error: Unable to resolve module ./foo from /a/x.tsx: none\n  10 | a\n> 11 | import foo', '/a')).toMatchObject([{ file: 'x.tsx', line: 11, symbol: './foo' }]);
});

test('the server answers after READY, and a preview that dies is started again on its port', async () => {
  const f = await fixture();
  const built = await f.trials.buildWeb(f.app);
  if (!built.ok) throw new Error('no build');
  const app = await f.trials.serve(built.app, { mode: 'preview', dataDir: join(f.paths.data, 'p') });
  expect(app.logs()).toContain('mode preview');
  await fetch(`${app.url}/die`);
  await expect.poll(() => fetch(`${app.url}/_health`).then((r) => r.ok, () => false), { timeout: 8000, interval: 200 }).toBe(true);
  await app.stop();
  await expect(fetch(`${app.url}/_health`)).rejects.toThrow();
});

test('a server that names another port than its own is not believed', async () => {
  const f = await fixture();
  const other = createServer((_, res) => res.end('{"ok":true}'));
  await new Promise<void>((done) => other.listen(0, '127.0.0.1', done));
  const { port } = other.address() as AddressInfo;
  const main = join(f.app, 'runtime/server/main.ts');
  await writeFile(main, (await readFile(main, 'utf8')).replace("'READY ' + s.address().port", `'READY ${port}'`));
  const built = await f.trials.buildWeb(f.app);
  if (!built.ok) throw new Error('no build');
  await expect(f.trials.serve(built.app, { mode: 'test', dataDir: join(f.paths.data, 'q') })).rejects.toThrow(`it says port ${port}, and it was given`);
  other.close();
});

test('a build follows no link the app left in .out: nothing of the state is taken or removed', { timeout: 45_000 }, async () => {
  const f = await fixture();
  await f.put(join(f.paths.state, 'web/index.html'), 'STATE');
  await f.put(join(f.paths.state, 'expo-runs'), '');
  await rm(join(f.app, '.out'), { recursive: true });
  await symlink('../../state', join(f.app, '.out'));
  await symlink(join(f.paths.state, 'web/index.html'), join(f.app, 'stolen.html')); // and no source that is a link
  expect((await f.trials.buildWeb(f.app)).ok).toBe(true);
  expect(await readFile(join(f.paths.state, 'web/index.html'), 'utf8')).toBe('STATE');
  expect(await readFile(join(f.app, '.out/web/index.html'), 'utf8')).toContain('<html');
});

test('a server that cannot start is did-not-run, never a pass', async () => {
  const f = await fixture();
  await writeFile(join(f.app, 'bad-server'), '');
  const tried = await f.trials.try({ task: f.task, testsDir: f.tests, model: f.model, tests: 'none' });
  expect(tried.verdict).toBe('did-not-run');
  expect(tried.text).toMatch(/^try: did-not-run {2}The app server did not start/);
});

test('an unsteady test blocks only when it guards something, and nothing found is not a pass', () => {
  const row = { ...named('T-113 pays once', 'T-113 pays once', '', 'SCR-1'), verdict: 'fail' as const, unsteady: true };
  const ok = named('T-1 opens', 'T-1 opens', '', 'SCR-1');
  expect(summarise([row, ok], []).verdict).toBe('pass');
  expect(summarise([{ ...row, guards: ['money'] }, ok], []).verdict).toBe('fail');
  expect(summarise([], []).verdict).toBe('did-not-run');
  expect(named('SCR-006.t4 tip @money', 'SCR-006.t4 tip @money', '@money', null)).toMatchObject({ id: 'SCR-006.t4', screen: 'SCR-006', guards: ['money'], title: 'SCR-006.t4 tip' });
  expect(facts('Error: x\nExpected string: "23.50"\nReceived string: "22.00"')).toMatchObject({ expected: '"23.50"', got: '"22.00"' });
  // a list: what the runner prints is a comparison line by line, and its first line alone says nothing
  const list = '\n\n- Expected  - 1\n+ Received  + 4\n\n- Array []\n+ Array [\n+   "SCR-002.cup",\n+   "no ID",\n+ ]';
  expect(facts(`Error: expect(received).toEqual(expected) // deep equality${list}`)).toMatchObject({ expected: 'Array []', got: 'Array [ "SCR-002.cup", "no ID", ]' });
  const said = facts(`Error: can be pressed, but no button of the sheet: SCR-002.cup, no ID\n\nexpect(received).toEqual(expected) // deep equality${list}`);
  expect(said.message).toBe('Error: can be pressed, but no button of the sheet: SCR-002.cup, no ID');
});
