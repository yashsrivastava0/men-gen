import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { load } from './load.ts';
import { tables } from './tiny-app.ts';

const { openMemoryStore } = await load('store/memory/index');
const folderOf = () => mkdtempSync(join(tmpdir(), 'mde-store-'));
const open = (folder: string, more = {}) => openMemoryStore({ tables, shapeVersion: 1, appId: 'tiny', appVersion: 'v1', folder, ...more });
const add = (store: { write: (fn: (tx: { add: (t: string, v: object) => Promise<unknown> }) => Promise<unknown>) => Promise<unknown> }, id: string) => store.write((tx) => tx.add('Person', { id, name: id, role: 'owner' }));

it('what was saved is there after a new start; one process for each folder', async () => {
  const folder = folderOf(), a = await open(folder);
  await add(a, 'x');
  await expect(open(folder)).rejects.toThrow(/in_use/);
  await a.close();
  const b = await open(folder);
  expect(await b.read((tx: { count: (t: string) => Promise<number> }) => tx.count('Person'))).toBe(1);
  await b.close();
});
it('a bad file: the one before is used and it is said; two bad files stop the start and stay as they are', async () => {
  const folder = folderOf(), a = await open(folder), said: string[] = [];
  await add(a, 'x'); await add(a, 'y'); await a.close();
  writeFileSync(join(folder, 'store.json'), 'half a fi');
  const b = await open(folder, { say: (t: string) => said.push(t) });
  expect(await b.read((tx: { count: (t: string) => Promise<number> }) => tx.count('Person'))).toBe(1);
  expect(said).toHaveLength(1);
  await b.close();
  writeFileSync(join(folder, 'store.prev.json'), 'bad too');
  await expect(open(folder)).rejects.toThrow(/bad_file/);
  expect(readFileSync(join(folder, 'store.json'), 'utf8')).toBe('half a fi');
});
it('an older shape is upgraded in order and checked; the old file is kept', async () => {
  const folder = folderOf(), a = await open(folder);
  await add(a, 'x'); await a.close();
  const b = await open(folder, { shapeVersion: 2, upgrades: [{ to: 2, up: (rows: { Person: { mail_on: boolean }[] }) => { for (const r of rows.Person) r.mail_on = true; } }] });
  expect((await b.dump()).Person[0].mail_on).toBe(true);
  await b.close();
  expect(readFileSync(join(folder, 'store.shape-1.json'), 'utf8')).toContain('"shape":1');
});
it('a kill right after the commit loses nothing', async () => {
  const folder = folderOf(), template = join(import.meta.dirname, '../../../template');
  const script = join(folder, 'child.ts');
  writeFileSync(script, `import { openMemoryStore } from ${JSON.stringify(join(template, 'runtime/server/store/memory/index.ts'))};
(async () => { const s = await openMemoryStore({ tables: ${JSON.stringify(tables)} as never, shapeVersion: 1, appId: 'tiny', appVersion: 'v1', folder: ${JSON.stringify(folder)} });
await s.write((tx) => tx.add('Person', { id: 'x', name: 'x', role: 'owner' })); process.kill(process.pid, 'SIGKILL'); })();`);
  const signal = await new Promise((done) => spawn(join(template, 'node_modules/.bin/tsx'), [script], { stdio: 'inherit' }).on('exit', (code, s) => done(s ?? code)));
  expect(['SIGKILL', 137]).toContain(signal);
  const b = await open(folder); // the lock of the dead process is taken over
  expect(await b.read((tx: { count: (t: string) => Promise<number> }) => tx.count('Person'))).toBe(1);
  await b.close();
});
