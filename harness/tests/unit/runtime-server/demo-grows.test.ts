/** The preview keeps its data from version to version. Demo rows a change adds must appear; typed rows stay. */
import { expect, it } from 'vitest';
import { generated, tables, tinyServer } from './tiny-app.ts';
import { load } from './load.ts';

it('a preview restarted with more demo rows shows them and keeps what was typed', async () => {
  const { openMemoryStore } = await load('store/memory/index');
  const { createApp } = await load('app');
  const { createLog } = await load('log');
  const first = await tinyServer('preview');
  await first.ask('POST', '/api/tasks', { title: 'Typed by me', save_key: 'k1' });

  const more = { ...generated, demoSets: { ...generated.demoSets, typical: [...generated.demoSets.typical, { thing: 'Task', values: { id: 't2', title: 'Added by a change', owner: 'anna' } }] } };
  const titles = async (server: { store: { dump(): Promise<Record<string, { title: string }[]>> } }) => (await server.store.dump())['Task']!.map((t) => t.title).sort();
  const restart = async (mode: string, app: object) => {
    const store = await openMemoryStore({ tables, shapeVersion: 1, appId: 'tiny', appVersion: 'v2', folder: '' });
    await store.reset(await first.store.dump()); // what the data folder held
    const server = createApp({ generated: app, store, mode, log: createLog({ file: '', build: 'b', version: 'v2', quiet: true }), version: 'v2' });
    await server.start('typical');
    return server;
  };

  expect(await titles(await restart('preview', more))).toEqual(['Added by a change', 'First', 'Typed by me']);
  expect(await titles(await restart('preview', generated))).toEqual(['First', 'Typed by me']); // unchanged demo data: nothing moves
  expect(await titles(await restart('production', more))).toEqual(['First', 'Typed by me']);
});
