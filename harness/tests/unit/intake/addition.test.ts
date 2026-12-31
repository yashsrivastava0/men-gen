/** A new piece of the book onto the book of a built app (design 2.13, steps 3 and 4). */
import { rm } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BuildPaths } from '../../../src/contracts/index.ts';
import { additionModels } from '../../../src/intake/addition.ts';
import { additionFolder, both, bread, breadHash, builtFrom, newField, newScreen, type Records } from './addition-folder.ts';
import { config } from './fakes.ts';

let paths: BuildPaths;
let temp = '';
let bookHash = '';
beforeAll(async () => {
  ({ paths, temp } = await builtFrom());
  bookHash = await breadHash();
});
afterAll(() => rm(temp, { recursive: true, force: true }));

const convert = (additions: string[]) => additionModels({ book: `${paths.live}/spec`, additions, bookHash, answers: { country: 'DE', currency: 'EUR' }, paths, config });
const addition = (records: Records, o: { replaces?: string[]; removes?: string[]; bookHash?: string; hash?: string } = {}) =>
  additionFolder(temp, { bookHash, records, ...o });

describe('an addition to a book', { timeout: 60_000 }, () => {
  it('a new screen and a new field are in the model of the merged book, and were not before', async () => {
    const folder = await addition(both(await newScreen(), await newField()), { replaces: ['ENT-001'] });
    const { before, after } = await convert([folder]);
    expect(before.screens['SCR-031']).toBeUndefined();
    expect(before.things['Order']!.fields['bag_note']).toBeUndefined();
    expect(after.screens['SCR-031']).toMatchObject({ name: 'bag_note', title: 'Note for the bag' });
    expect(after.things['Order']!.fields['bag_note']).toMatchObject({ type: 'text', required: false });
    expect(Object.keys(after.screens)).toHaveLength(Object.keys(before.screens).length + 1);
  });

  it('an earlier addition is part of what the next one is measured against', async () => {
    const first = await addition(await newScreen());
    const second = await addition(await newScreen('SCR-032', 'second_note', 'A second note'));
    const { before, after } = await convert([first, second]);
    expect(before.screens['SCR-031']).toBeDefined();
    expect(before.screens['SCR-032']).toBeUndefined();
    expect(after.screens['SCR-032']).toBeDefined();
  });

  it('is refused when it was written for another book, or is not what was written', async () => {
    const records = await newScreen();
    await expect(convert([await addition(records, { bookHash: 'f'.repeat(64) })])).rejects.toThrow('written for another book');
    await expect(convert([await addition(records, { hash: '0'.repeat(64) })])).rejects.toThrow('own hash');
  });

  it('is refused when it changes a record it does not name, reuses a number, or removes what is not there', async () => {
    await expect(convert([await addition(await newField())])).rejects.toThrow('`replaces` does not name it');
    await expect(convert([await addition({}, { removes: ['SCR-099'] })])).rejects.toThrow('has no such record');
    const rule = (await bread()).rules[0]!;
    await expect(convert([await addition({ rules: [{ ...rule, id: 'RUL-000', text: 'Another rule.' }] })])).rejects.toThrow('not above the highest');
  });

  it('is refused when the merged book does not pass the checks of a book', async () => {
    const records = (await newScreen()) as { works: { actions: { operation: string }[] }[] };
    records.works[0]!.actions[0]!.operation = 'noSuchCall';
    await expect(convert([await addition(records as Records)])).rejects.toThrow('noSuchCall');
  });
});
