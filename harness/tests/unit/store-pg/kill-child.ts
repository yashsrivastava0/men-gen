/** Run by kill.test.ts in its own process: writes three rows in one transaction, says the number after the commit, and goes on until it is killed. */
const [store, folder, migrationsDir, tables] = process.argv.slice(2) as [string, string, string, string];
interface Tx { add(thing: string, values: object): Promise<unknown>; get(thing: string, id: string): Promise<unknown>; count(thing: string): Promise<number> }
interface Store { write<T>(fn: (tx: Tx) => Promise<T>): Promise<T>; read<T>(fn: (tx: Tx) => Promise<T>): Promise<T> }
const { openPgStore } = await import(store) as { openPgStore(o: object): Promise<Store> };
const pg = await openPgStore({ tables: JSON.parse(tables), shapeVersion: 1, appId: 'kill', appVersion: 'v1', folder, migrationsDir });
for (let n = await pg.read((tx) => tx.count('_once')); ; n += 1) {
  await pg.write(async (tx) => {
    await tx.add('Move', { id: `m${n}`, owner: `p${n}` });
    await tx.add('Parent', { id: `p${n}`, name: `Name ${n}`, move: `m${n}` });
    await tx.add('_once', { id: `k${n}`, call: 'addMove', answer: { id: `m${n}` } });
  });
  process.stdout.write(`saved ${n}\n`);
}
export {};
