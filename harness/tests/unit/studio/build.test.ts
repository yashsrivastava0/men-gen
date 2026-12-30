import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { prepareStudio } from '../../../src/studio/build.ts';

let dir = '';
let root = '';
let lock = '';
let builds = 0;
const said: string[] = [];
const bundle = async (from: string, out: string) => {
  builds += 1;
  await mkdir(out, { recursive: true });
  await writeFile(join(out, 'index.html'), await readFile(join(from, 'src.ts'), 'utf8'));
};
const prepare = (o: { bundle?: typeof bundle } = {}) => prepareStudio({ root, lock, bundle, log: (l) => said.push(l), ...o });

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'studio-build-'));
  root = join(dir, 'studio');
  lock = join(dir, 'pnpm-lock.yaml');
  await mkdir(root);
  await writeFile(join(root, 'src.ts'), 'one');
  await writeFile(lock, 'a');
  builds = 0;
  said.length = 0;
});
afterEach(() => rm(dir, { recursive: true, force: true }));

it('builds only when the sources or the lock file changed, and keeps the old page when a build fails', async () => {
  const dist = await prepare();
  expect(dist).toBe(join(root, 'dist'));
  expect(said).toEqual(['Preparing Studio (first start only, under a minute)...']);
  await prepare();
  expect(builds).toBe(1);
  await writeFile(lock, 'b');
  await prepare();
  expect(builds).toBe(2);
  await writeFile(join(root, 'src.ts'), 'two');
  await expect(prepare({ bundle: async (_from, out) => { await mkdir(out, { recursive: true }); await writeFile(join(out, 'index.html'), 'half'); throw new Error('no such module\nat x'); } }))
    .rejects.toMatchObject({ code: 'studio_build', message: expect.stringContaining('no such module.') });
  expect(await readFile(join(dist, 'index.html'), 'utf8')).toBe('one');
  await prepare();
  expect(await readFile(join(dist, 'index.html'), 'utf8')).toBe('two');
  expect((await readdir(root)).sort()).toEqual(['dist', 'src.ts']);
});
