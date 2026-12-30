/** A small hand-made model for the backend tests. Only the parts the backend reads are filled. */
import type { AppModel, FieldRecord, FieldType, ThingRecord } from '../../../src/contracts/index.ts';

export const field = (type: FieldType, o: Partial<FieldRecord> = {}): FieldRecord => ({
  name: '', type, book_type: type, required: false, many: false, choices: [], refers_to: '', unit: '', limits: '', means: '', written_by: '', seen_by: '', formula: '', example: '', by: 'book', ...o,
});
export const thing = (fields: Record<string, FieldRecord>, o: Partial<ThingRecord> = {}): ThingRecord => ({
  id: 'ENT-001', label: '', means: '', whose: '', how_many: '', fields, field_order: Object.keys(fields), states: [], moves: [], unique: [], on_delete: 'refuse', screens: [], by: 'book', ...o,
});
export const modelOf = (things: Record<string, ThingRecord>, calls: Record<string, { area: string }> = {}): AppModel =>
  ({ model_version: 1, things, calls }) as unknown as AppModel;

export const small = (): AppModel => modelOf({
  Parent: thing({ id: field('id', { required: true }), name: field('text', { required: true }), move: field('reference', { refers_to: 'Move' }) }, { unique: [{ fields: ['move', 'name'] }] }),
  Move: thing({ id: field('id', { required: true }), owner: field('reference', { refers_to: 'Parent', required: true }), day: field('date') }),
  Task: thing({
    id: field('id', { required: true }), title: field('text', { required: true }), move: field('reference', { refers_to: 'Move', required: true }),
    state: field('choice', { choices: ['open', 'done'], required: true }), price: field('money'), done_at: field('moment'), helpers: field('reference', { refers_to: 'Parent', many: true }),
    days: field('choice', { choices: ['mon', 'tue'], many: true }), weight: field('number'),
  }, { unique: [{ fields: ['move'], when: 'state=open' }], on_delete: 'refuse' }),
}, { addTask: { area: 'tasks' }, listTasks: { area: 'tasks' }, me: { area: 'me' } });
