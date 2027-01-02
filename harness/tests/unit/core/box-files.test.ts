/** What a boxed command leaves is read and written without following a link, at any step of the path. */
import { execFileSync } from 'node:child_process';
import { lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { copyFromBox, freshBoxFolder, hasBoxFile, moveIntoBox, readBoxFile, removeBoxPath, writeBoxFile } from '../../../src/core/index.ts';

let root = '';
let app = '';
let state = '';
beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), 'box-files-')));
  [app, state] = [join(root, 'app'), join(root, 'state')];
  await mkdir(join(app, '.out/tests'), { recursive: true });
  await mkdir(join(state, 'web'), { recursive: true });
  await writeFile(join(state, 'a.json'), 'STATE');
  await writeFile(join(state, 'web/index.html'), 'STATE');
});
afterEach(() => rm(root, { recursive: true, force: true }));
const untouched = async () => {
  expect([await readFile(join(state, 'a.json'), 'utf8'), await readFile(join(state, 'web/index.html'), 'utf8'), (await readdir(state)).sort()]).toEqual(['STATE', 'STATE', ['a.json', 'web']]);
};

it('a plain file is read; a link, one on the way, a pipe and a folder are not', async () => {
  await writeBoxFile(app, '.out/tests/a.json', 'mine');
  expect([await readBoxFile(app, '.out/tests/a.json'), await hasBoxFile(app, '.out/tests/a.json')]).toEqual(['mine', true]);
  await symlink(join(state, 'a.json'), join(app, '.out/tests/link.json'));
  await symlink('../../state', join(app, '.out/way'));
  execFileSync('mkfifo', [join(app, '.out/pipe')]);
  for (const path of ['.out/tests/link.json', '.out/way/a.json', '.out/pipe', '.out/tests', '.out/none', '../state/a.json']) {
    await expect(readBoxFile(app, path), path).rejects.toThrow();
    expect(await hasBoxFile(app, path), path).toBe(false);
  }
});

it('what is written, made or removed stays in the folder; a link in the way is replaced', async () => {
  await rm(join(app, '.out'), { recursive: true });
  await symlink('../state', join(app, '.out'));
  await removeBoxPath(app, '.out/web');
  await removeBoxPath(app, '.out/web/index.html');
  await untouched();
  await writeBoxFile(app, '.out/a.json', 'mine');
  expect((await lstat(join(app, '.out'))).isDirectory()).toBe(true);
  await symlink(join(state, 'a.json'), join(app, '.out/b.json'));
  await writeBoxFile(app, '.out/b.json', 'mine');
  await symlink('../../state', join(app, '.out/tests'));
  await freshBoxFolder(app, '.out/tests/web');
  expect(await readdir(join(app, '.out/tests/web'))).toEqual([]);
  const made = join(root, 'made');
  await mkdir(made);
  await rm(join(app, '.out'), { recursive: true });
  await symlink('../state', join(app, '.out'));
  await moveIntoBox(made, app, '.out/web');
  expect(await readdir(join(app, '.out/web'))).toEqual([]);
  await untouched();
});

it('many files written at once into folders that are not there yet are all there', async () => {
  const names = Array.from({ length: 200 }, (_, i) => `new/${i % 5}/deep/${i}.txt`);
  await Promise.all(names.map((name) => writeBoxFile(app, name, name)));
  for (const name of names) expect(await readBoxFile(app, name)).toBe(name);
});

it('a copy takes folders and plain files, no link and no pipe', async () => {
  await writeBoxFile(app, '.out/web/index.html', 'page');
  await writeBoxFile(app, '.out/web/js/a.js', 'code');
  await symlink(join(state, 'a.json'), join(app, '.out/web/a.json'));
  await symlink('../../../state', join(app, '.out/web/all'));
  execFileSync('mkfifo', [join(app, '.out/web/pipe')]);
  expect(await copyFromBox(app, '.out/web', join(root, 'kept'))).toEqual(['index.html', 'js/a.js']);
  expect((await readdir(join(root, 'kept'))).sort()).toEqual(['index.html', 'js']);
  await rm(join(app, '.out/web'), { recursive: true });
  await symlink('../../state/web', join(app, '.out/web'));
  await expect(copyFromBox(app, '.out/web', join(root, 'other'))).rejects.toThrow();
});
