/** What the saved file holds and this version does not know: a removed thing, a newer version's choice, and rows an upgrade stranded. */
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { load } from './load.ts';
import { tables } from './tiny-app.ts';

const { openMemoryStore } = await load('store/memory/index');
const { mergeDemo } = await load('demo-merge');
const { Person, Task } = tables;
const folderOf = () => mkdtempSync(join(tmpdir(), 'mde-stays-'));
const open = (folder: string, more = {}) => openMemoryStore({ tables, shapeVersion: 1, appId: 'tiny', appVersion: 'v1', folder, ...more });
type Tx = { add: (t: string, v: object) => Promise<unknown> };
type Rows = Record<string, Record<string, unknown>[]>;
const add = (store: { write: (fn: (tx: Tx) => Promise<unknown>) => Promise<unknown> }, thing: string, values: object) => store.write((tx) => tx.add(thing, values));

async function twoTasks(): Promise<string> {
  const folder = folderOf(), a = await open(folder);
  await add(a, 'Person', { id: 'x', name: 'x', role: 'owner' });
  await add(a, 'Task', { id: 't', title: 'one', owner: 'x' });
  await add(a, 'Task', { id: 'u', title: 'two', owner: 'x' });
  await a.close();
  return folder;
}
const renamed = { Person, Todo: { ...Task, thing: 'Todo' } };
const upTo2 = (up: (rows: Rows) => void, more = {}) => ({ tables: renamed, shapeVersion: 2, upgrades: [{ to: 2, up, ...more }] });

it('rows left under a thing\'s old name stop the start, and the file stays as it was', async () => {
  const folder = await twoTasks(), before = readFileSync(join(folder, 'store.json'), 'utf8');
  await expect(open(folder, upTo2(() => {}))).rejects.toThrow(/unknown_thing/); // a rename nobody moved the rows for
  await expect(open(folder, upTo2((r) => { r.Todo = r.Task!.splice(0, 1); }))).rejects.toThrow(/unknown_thing/); // only some moved
  await expect(open(folder, { tables: { Person }, shapeVersion: 2, upgrades: [{ to: 2, up: (r: Rows) => { r.Task![0]!.title = 'filled'; } }] })).rejects.toThrow(/unknown_thing/);
  await expect(open(folder, upTo2((r) => { r.Todos = r.Task!; delete r.Task; }))).rejects.toThrow(/unknown_thing/); // a name the app does not have
  expect(readFileSync(join(folder, 'store.json'), 'utf8')).toBe(before);
});
it('moved rows, and rows a step says it leaves, pass', async () => {
  const moved = await open(await twoTasks(), upTo2((r) => { r.Todo = r.Task!; delete r.Task; }));
  expect((await moved.dump()).Todo).toHaveLength(2);
  await moved.close();
  const left = await open(await twoTasks(), upTo2(() => {}, { leaves: ['Task'] }));
  expect((await left.dump()).Task).toHaveLength(2);
  await left.close();
});
it('a removed thing keeps its rows through the upgrade and through merging demo data', async () => {
  const folder = await twoTasks(), g = { tables: { Person }, demoSets: { typical: [{ thing: 'Person', values: { id: 'anna', name: 'Anna', role: 'owner' } }] } };
  const b = await open(folder, { tables: { Person }, shapeVersion: 2 });
  await mergeDemo(g, b, 'typical', '2027-01-01T00:00:00Z');
  expect((await b.dump()).Task).toHaveLength(2);
  expect((await b.dump()).Person).toHaveLength(2);
  await expect(b.reset({ Nonsense: [{ id: 'n' }] })).rejects.toThrow(/unknown_thing/);
  await b.close();
  const later = await open(folder, { tables: { Person }, shapeVersion: 3 });
  expect((await later.dump()).Task).toHaveLength(2);
  await later.close();
});

const withRoles = (choices: string[]) => {
  const fields = Person.fields as Record<string, object>; // the fixture's type names only `id`
  return { ...tables, Person: { ...Person, fields: { ...fields, role: { ...fields.role, choices } } } };
};
const newer = withRoles(['owner', 'helper', 'guest', 'coach']);
for (const used of [true, false]) {
  it(`a newer version's choice stays through a later upgrade and a merge, ${used ? 'used' : 'not used'} after going back`, async () => {
    const folder = folderOf(), a = await open(folder, { tables: newer, shapeVersion: 2 });
    await add(a, 'Person', { id: 'c', name: 'c', role: 'coach' }); await a.close();
    const back = await open(folder);
    if (used) await add(back, 'Person', { id: 'y', name: 'y', role: 'owner' });
    await back.close();
    const later = await open(folder, { shapeVersion: 3 });
    await mergeDemo({ tables, demoSets: { typical: [] } }, later, 'typical', '2027-01-01T00:00:00Z');
    expect((await later.dump()).Person.find((r: { id: string }) => r.id === 'c').role).toBe('coach');
    await expect(add(later, 'Person', { id: 'z', name: 'z', role: 'coach' })).rejects.toThrow(/unknown_choice/);
    await later.close();
  });
}
it('a choice this change takes away still stops the upgrade', async () => {
  const folder = folderOf(), a = await open(folder);
  await add(a, 'Person', { id: 'g', name: 'g', role: 'guest' }); await a.close();
  await expect(open(folder, { tables: withRoles(['owner', 'helper']), shapeVersion: 2 })).rejects.toThrow(/unknown_choice/);
});
