/** The move after going back: a newer choice stays in the saved file, and the person is told truly what stayed (design 3.9). */
import { expect, it } from 'vitest';
import { load } from '../runtime-server/load.ts';
import { tables } from '../runtime-server/tiny-app.ts';

const { openMemoryStore } = await load('store/memory/index');
const move = await load('store/pg/move');
const f = (type: string, more = {}) => ({ type, required: false, many: false, choices: [], refersTo: '', ...more });
const spec = {
  Gym: { thing: 'Gym', unique: [], onDelete: 'refuse', states: ['open', 'closed'], startState: 'open',
    fields: { id: f('id', { required: true }), state: f('choice', { required: true, choices: ['open', 'closed'] }), size: f('choice', { choices: ['small'] }),
      kind: f('choice', { required: true, choices: ['yoga'] }), days: f('choice', { many: true, choices: ['mon'] }) } },
};
// any store with the same checks will do as the target
const target = (t: object = spec) => openMemoryStore({ tables: t, shapeVersion: 1, appId: 'a', appVersion: 'v1', folder: '' });

it('moves a row with a newer version\'s choices; a state gets the start state', async () => {
  const saved = { Gym: [{ id: 'a', state: 'paused', size: 'huge', kind: 'yoga', days: ['mon', 'tue'] }] }, copy = structuredClone(saved);
  expect(move.isNewer({ shape: 1, tables: saved }, 1, spec)).toBe(true);
  const store = await target(), report = await move.moveKnown(saved, spec, store);
  expect(report.ok, report.say).toBe(true);
  expect((await store.dump()).Gym).toEqual([{ id: 'a', state: 'open', size: null, kind: 'yoga', days: ['mon'] }]);
  expect(saved).toEqual(copy);
  expect(report.say).toContain('3 choices this version does not have stay in the saved file.');
  expect(report.say).toContain('1 of them had to have a value and got the start state.');
  expect(report.say).not.toMatch(/newer|fields/);
});
it('never guesses a required value: the move stops and names it', async () => {
  const saved = { Gym: [{ id: 'a', state: 'open', kind: 'spin', days: [] }] }, copy = structuredClone(saved);
  const store = await target(), report = await move.moveKnown(saved, spec, store);
  expect(report.ok).toBe(false);
  expect(report.say).toContain('Gym.kind has no choice "spin"');
  expect((await store.dump()).Gym).toEqual([]);
  expect(saved).toEqual(copy);
});
it('says rows for rows and fields for fields, and blames no newer version', async () => {
  const { Person } = tables;
  const saved = { Person: [{ id: 'x', name: 'x', role: 'owner', nick: 'X' }], Task: [{ id: 't', title: 'one' }, { id: 'u', title: 'two' }], Note: [{ id: 'n' }], Empty: [] };
  const report = await move.moveKnown(saved, { Person }, await target({ Person }));
  expect(report.ok, report.say).toBe(true);
  expect(report.say).toBe('1 rows were moved and every one was read back the same. 2 rows of Task stay in the saved file: this version of the app has no Task.'
    + ' 1 row of Note stays in the saved file: this version of the app has no Note. 1 value in fields this version does not have stays in the saved file.');
});
