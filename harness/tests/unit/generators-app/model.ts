/** A small model made by hand, so each test changes only what it is about. */
import type { ActionRecord, AppModel, ScreenModel } from '../../../src/contracts/index.ts';

export function action(over: Partial<ActionRecord> = {}): ActionRecord {
  return {
    label: 'Go', word: '', does: '', stands: '', works_when: [], call: '', sends: {}, never: [], second_press: '', locked: '', danger: '', changes: '',
    says: '', leads_to: '', other_ways: [], hands_over: {}, back_from_there: '', reloads: [], empties: [], failures: {}, no_internet: '', answer_lost: '',
    others_see: '', by: 'book', ...over,
  };
}

export function screen(id: string, name: string, path: string, over: Partial<ScreenModel> = {}): ScreenModel {
  return {
    id, name, title: name, path, group: 'G1', family: '', kind: '', main: false, job: '', first_question: '', needs: [], who: ['ROL-001'], sign_in: 'needed',
    not_allowed: '', when_missing: '', back: '', after_leaving: '', opened_from: [], from_outside: [], works_on: [], modes: {}, parts: {}, inputs: {},
    actions: {}, moments: {}, order: { parts: [], inputs: [], actions: [] }, handover: [], reader_order: [], for_everybody: [], rules: [], layouts: {},
    layout: '', tests: {}, still_open: [], by: 'book', ...over,
  };
}

export function model(screens: ScreenModel[], over: Partial<AppModel> = {}): AppModel {
  return {
    model_schema: 'agent5.app.v1', model_version: 1, source: { book_schema: '', book_hash: '', label: '' },
    app: { name: 'Notes', slug: 'notes', scheme: 'notes', languages: ['en'], currency: null, country: null, story_day: '2026-01-01', about: [] },
    roles: { 'ROL-001': { name: 'member', who: [], first_screen: screens[0]?.id ?? null, main_places: [] } },
    groups: {}, journeys: {}, things: {}, calls: {}, shared: {}, rules: {}, messages: {}, phone: {}, everywhere: {},
    words: { en: { 'home.title': { text: 'Hello {name}', at: '', placeholders: ['name'], by: 'book' }, 'home.go': { text: 'Go', at: '', placeholders: [], by: 'book' } } },
    look: {
      chosen: 1, name: 'Plain', idea: '',
      colours: {
        ground: { light: '#FFFFFF', dark: '#000000', used_for: '' }, text: { light: '#000000', dark: '#FFFFFF', used_for: '' },
        main: { light: '#134925', dark: '#134925', used_for: '' }, text_on_main: { light: '#FFFFFF', dark: '#FFFFFF', used_for: '' },
      },
      fonts: [{ role: 'body', family: 'Inter', points: 18, weight: 400, line_height: 1.3, note: '' }], corner: 8, spacing: 12, spacing_text: '', shapes: '',
      depth: '', icons: '', pictures: '', touch_feedback: '', sound: '', motion: [], parts: {}, spoilers: [], patterns: {},
      character: { in_short: '', must_hold: [], must_not: [] }, navigation: { kind: 'none', places: {}, bar_on: [] }, chosen_assets: [], by: 'book',
    },
    components: { MainButton: { id: 'CMP-01', job: 'Is touched to go on.', holds: 'A word.', states: ['at rest', 'touched'], used_on: [], reader: '', by: 'book' } },
    demo: { rows: [], recipes: {} }, assets: {}, screens: Object.fromEntries(screens.map((one) => [one.id, one])), examples: [], hard_screen: null, removed: [], ...over,
  };
}

const part = (word: string, says: string) => ({ what: '', says, word, sources: [], format: '', missing: '', longest: '', modes: [], in_place_of: '', rules: [], by: 'book' });

/** Two screens, one with a part, an input and a button of each kind. */
export function small(): AppModel {
  const home = screen('SCR-001', 'home', '/', {
    parts: { 'SCR-001.line': part('home.title', 'Hello {name}'), 'SCR-001.free': part('', 'Text without a "key" </Txt> {x}') },
    inputs: { 'SCR-001.words': { label: 'Words', word: '', what: '', type: 'text', required: true, limits: '', starts_as: '', when_wrong: '', kept: '', writes: '', by: 'book' } },
    actions: { 'SCR-001.go': action({ word: 'home.go', call: 'save', leads_to: 'SCR-002', works_when: [{ condition: 'x', says_otherwise: 'y' }], failures: { not_found: { code: 'not_found', mode: '', kept: '', says: '', next: '', leads_to: '' } } }) },
    order: { parts: ['SCR-001.line'], inputs: [], actions: [] },
  });
  const show = screen('SCR-002', 'note_show', '/notes/:note_id', { opened_from: ['SCR-001'], needs: [{ name: 'note_id', type: 'id', means: '', required: true }, { name: 'page', type: 'whole_number', means: '', required: false }] });
  return model([home, show]);
}
