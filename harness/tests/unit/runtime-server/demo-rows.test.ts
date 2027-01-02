/** What `check` says about a worker's demo rows: every row that points at nothing, all at once (seen live: one a try). */
import { expect, it } from 'vitest';
import { generated } from './tiny-app.ts';
import { load } from './load.ts';

const NOW = '2027-01-02T09:00:00Z';
const withExtra = (rows: object[]) => ({ ...generated, demoSets: { typical: generated.demoSets.typical, full: [], broken: [], empty: [] }, extra: { typical: rows, full: [], broken: [], empty: [] } });
const task = (id: string, owner: string) => ({ thing: 'Task', values: { id, title: 'Made by a worker', owner } });

it('names every row that points at a row which is not there, and the rows that are', async () => {
  const { demoProblems } = await load('demo-rows');
  const found: string[] = await demoProblems(withExtra([task('a', 'carla'), task('b', 'anna'), task('c', 'dora')]), NOW);
  expect(found).toEqual([
    'set "typical": Task "a" points with `owner` at Person "carla", which is not in this set. Its Person rows: anna, ben.',
    'set "typical": Task "c" points with `owner` at Person "dora", which is not in this set. Its Person rows: anna, ben.',
  ]);
});

it('says what the store refuses in rows that point well, and nothing about good rows', async () => {
  const { demoProblems } = await load('demo-rows');
  const wrong = { thing: 'Person', values: { id: 'eve', name: 'Eve', role: 'queen' } };
  const found: string[] = await demoProblems(withExtra([wrong]), NOW);
  expect(found).toHaveLength(1);
  expect(found[0]).toMatch(/^set "typical": .*role/);
  expect(await demoProblems(withExtra([task('b', 'anna')]), NOW)).toEqual([]);
});
