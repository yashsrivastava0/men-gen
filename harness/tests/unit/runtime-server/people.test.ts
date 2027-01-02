/** Who a user ID belongs to, and the role: from the app's own tables, and from the app model where the tables alone mislead. */
import { expect, it } from 'vitest';
import { load } from './load.ts';

const f = (type: string, more = {}) => ({ type, required: false, many: false, choices: [], refersTo: '', ...more });
const table = (thing: string, fields: object) => ({ thing, fields: { id: f('id'), ...fields }, unique: [], onDelete: 'refuse', states: [], startState: '' });
const place = { Flat: [], Caretaker: [] };
const house = {
  Flat: table('Flat', { name: f('text') }),
  Phone: table('Phone', { state: f('choice', { choices: ['signed_in', 'signed_out'] }), flat: f('reference', { refersTo: 'Flat' }), entered_with_caretaker_code: f('yes_no'), reminder_on: f('yes_no') }),
};
const rows: Record<string, Record<string, object>> = {
  Flat: { 'flat-1': { id: 'flat-1', name: 'Flat 1' } },
  Phone: {
    own: { id: 'own', state: 'signed_in', entered_with_caretaker_code: false, reminder_on: true },
    care: { id: 'care', state: 'signed_in', entered_with_caretaker_code: true },
    gone: { id: 'gone', state: 'signed_out', entered_with_caretaker_code: false },
  },
};
const tx = { get: async (thing: string, id: string) => rows[thing]?.[id] ?? null, list: async (thing: string) => ({ rows: Object.values(rows[thing] ?? {}) }) };
const people = async (app: object, tables: object = house, places: object = place) => (await load('people')).createPeople({ tables, calls: {}, navigation: { places }, app });

it('follows the app model: the person is a phone, though a table is named like a role', async () => {
  const who = await people({ person: 'Phone' });
  expect(await who.find(tx, 'own')).toMatchObject({ thing: 'Phone', role: 'Flat' });
  expect(await who.find(tx, 'care')).toMatchObject({ thing: 'Phone', role: 'Caretaker' });
  expect(await who.find(tx, 'flat-1')).toBeNull();
  expect((await who.all(tx)).map((p: { id: string; role: string }) => `${p.id} ${p.role}`)).toEqual(['own Flat', 'care Caretaker', 'gone Flat']);
});

it('a row that says it is signed out is marked so, and no other', async () => {
  const who = await people({ person: 'Phone' });
  expect((await who.find(tx, 'gone')).away).toBe(true);
  expect((await who.find(tx, 'own')).away).toBeUndefined();
});

it('without a word from the app model, or with one that is also a role, every table named like a role counts', async () => {
  expect(await (await people({})).find(tx, 'flat-1')).toMatchObject({ thing: 'Flat', role: 'Flat' });
  const two = { Parent: table('Parent', { name: f('text') }), Mover: table('Mover', { name: f('text') }) };
  const both = await people({ person: 'Mover' }, two, { Parent: [], Mover: [] });
  const family = { get: async (thing: string, id: string) => (thing === 'Parent' && id === 'mum' ? { id } : null) };
  expect(await both.find(family, 'mum')).toMatchObject({ thing: 'Parent', role: 'Parent' });
});
