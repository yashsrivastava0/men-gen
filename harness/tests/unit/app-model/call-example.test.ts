/** What the help shows is copied by every model that plans: a list a page draws holds whole entries, as the calls of a book do. */
import { expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { callOps } from '../../../src/app-model/ops/call.ts';
import { dataOutputs } from '../../../src/generators/data/index.ts';
import { referenceModel } from '../checks/model.ts';

it('the example of call.add answers with whole rows, not with their IDs', () => {
  const model = referenceModel() as AppModel;
  const thing = Object.keys(model.things)[0]!;
  const example = callOps.find((o) => o.op === 'call.add')!.example as { out: Record<string, { ref: string }> };
  const op = JSON.parse(JSON.stringify({ op: 'call.add', why: 'asked', ...example }).replaceAll('Note.id', `${thing}.id`));
  const made = createAppModelStore().apply(model, [op], { actor: 'code', by: 'chg_1', add_only: true, user_change: true });
  if (!made.ok) throw new Error(made.why);
  const written = String(dataOutputs(made.model).get('shared/generated/calls/notes.ts'));
  for (const field of ['id', ...Object.keys(model.things[thing]!.fields)]) expect(written).toMatch(new RegExp(`\\b${field}\\??: `));
  expect(written).not.toContain('Record<string, unknown>');
});

it('parts that are named stay the only ones', () => {
  const model = referenceModel() as AppModel;
  const thing = Object.keys(model.things)[0]!;
  const out = { notes: { type: 'record', ref: `${thing}.id`, many: true }, 'notes.id': { type: 'id', ref: `${thing}.id`, of: 'notes' } };
  const made = createAppModelStore().apply(model, [{ op: 'call.add', why: 'asked', name: 'listNotes', method: 'GET', path: '/notes', does: 'x', out }] as never, { actor: 'code', by: 'chg_1', add_only: true, user_change: true });
  expect(made.ok && made.model.calls['listNotes']!.out_order).toEqual(['notes', 'notes.id']);
});
