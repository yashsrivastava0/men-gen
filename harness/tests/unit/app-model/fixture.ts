/** A hand-made model of a small notes app, built with the operations themselves. */
import { createAppModelStore } from '../../../src/app-model/index.ts';
import type { AppModel, ModelOp, OpContext } from '../../../src/contracts/index.ts';

export const store = createAppModelStore();
export const wish: OpContext = { actor: 'editor', by: 'chg_1', add_only: false, user_change: true };
export const building: OpContext = { actor: 'shared-fixer', by: 'chg_2', add_only: true, user_change: false };
export const why = 'test';

const empty: AppModel = {
  model_schema: 'agent5.app.v1', model_version: 1, source: { book_schema: 's', book_hash: 'h', label: '' },
  app: { name: 'Notes', slug: 'notes', scheme: 'notes', languages: ['en'], currency: null, country: null, story_day: '2027-01-12', about: [] },
  roles: {}, groups: {}, journeys: {}, things: {}, calls: {}, shared: {}, rules: {}, messages: {}, phone: {}, everywhere: {}, words: { en: {} },
  look: {
    chosen: 1, name: '', idea: '', colours: { main: { light: '#1F5A3D', dark: '#1F5A3D', used_for: '' }, on_main: { light: '#FFFFFF', dark: '#FFFFFF', used_for: '' } }, fonts: [],
    corner: 8, spacing: 16, spacing_text: '', shapes: '', depth: '', icons: '', pictures: '', touch_feedback: '', sound: '', motion: [], parts: { ItemRow: { looks: 'flat', states: '' } }, spoilers: [], patterns: {},
    character: { in_short: '', must_hold: [], must_not: [] }, navigation: { kind: 'none', places: {}, bar_on: [] }, chosen_assets: [], by: 'book',
  },
  components: {}, demo: { rows: [], recipes: {} }, assets: {}, screens: {}, examples: [], hard_screen: null, removed: [],
};
export const seedOps: ModelOp[] = [
  { op: 'thing.add', why, thing: { name: 'Note', fields: [{ name: 'text', type: 'text' }] } },
  { op: 'call.add', why, name: 'addNote', method: 'POST', path: '/notes', does: 'Adds a note.', in: { text: { type: 'text', ref: 'Note.text' } }, out: { note: { type: 'reference', ref: 'Note.id' } } },
  { op: 'screen.add', why, screen: { name: 'note_list', title: 'Notes', path: '/notes', job: 'Reads notes.' } },
  { op: 'element.add', why, screen: 'SCR-H01', kind: 'button', name: 'add', text: 'Add', set: { call: 'addNote', sends: { text: 'typed.text' } } },
  { op: 'rule.add', why, text: 'A note is short.' },
];
export function ok(model: AppModel, ops: ModelOp[], ctx = wish): AppModel {
  const r = store.apply(model, ops, ctx);
  if (!r.ok) throw new Error(`${r.code}: ${r.why}`);
  return r.model;
}
export const small = ok(empty, seedOps);
