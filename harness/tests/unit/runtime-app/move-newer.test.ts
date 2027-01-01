/** Data of a newer version, kept when the app was taken back: the move takes what this version has (design 3.9). */
import { expect, it } from 'vitest';

// loaded by a path in a variable: the template is type-checked by its own project, not by the harness
const MOVE = '../../../template/runtime/server/store/pg/move.ts';
const { asThisVersion } = (await import(/* @vite-ignore */ MOVE)) as { asThisVersion(saved: unknown, tables: unknown): { rows: unknown; left: number } };

it('leaves newer fields and tables behind, keeps the server\'s own tables, and counts what stays', () => {
  const tables = { GymClass: { thing: 'GymClass', fields: { name: { type: 'text' } } } };
  const saved = {
    GymClass: [{ id: 'a', name: 'Yoga', coach_note: 'Bring a mat' }, { id: 'b', name: 'Spin', coach_note: null }],
    Notice: [{ id: 'n', text: 'new in the newer version' }],
    _marks: [{ id: 'm', thing: 'GymClass', row: 'a', mark: 'k' }],
  };
  expect(asThisVersion(saved, tables)).toEqual({
    rows: { GymClass: [{ id: 'a', name: 'Yoga' }, { id: 'b', name: 'Spin' }], _marks: saved._marks },
    left: 2,
  });
});
