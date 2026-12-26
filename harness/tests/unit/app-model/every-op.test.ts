/** Every named operation: it works, it refuses with the right code, and applying it again changes nothing (design 2.6). */
import { describe, expect, it } from 'vitest';
import { MODEL_OPS, type AppModel, type ModelOp, type ModelOpName, type OpContext } from '../../../src/contracts/index.ts';
import { canonicalJson } from '../../../src/core/index.ts';
import { ok, small, store, why, wish } from './fixture.ts';

const S = 'SCR-H01';
const code: OpContext = { ...wish, actor: 'code' };
const step = { screen: S, action: '', does: 'Opens', hands_over: '', worries: '' };
const asset = { file: 'a.webp', kind: 'photo', title: 'A', source: 's', licence: 'CC0', may_ship: 'yes', sha256: '0' };
const zone = { name: 'top', from_percent: 0, to_percent: 100, stays: false, parts: [`${S}.add`], components: [] };
const line = { given: 'One note.', when: 'It opens.', then: 'It is shown.' };
/** a richer model, so that every operation has something to work on */
const base: AppModel = ok(small, [
  { op: 'shared.add', why, name: 'draft', means: 'being written', fields: { text: { type: 'text' }, old: { type: 'text' } } },
  { op: 'test_line.add', why, screen: S, ...line },
  { op: 'journey.set', why, set: { name: 'Writing', steps: [step] } },
  { op: 'message.set', why, text: 'Read.', set: { when: 'read', channel: 'push', opens: S } },
  { op: 'phone.set', why, ability: 'camera', set: { asks_with: 'For a photo.', expo_part: 'expo-image-picker' } },
  { op: 'word.add', why, key: 'note_list.hello', text: 'Hello {name}' },
  { op: 'demo.set_row', why, thing: 'Note', set: 'typical', values: { id: 'n1', text: 'Milk' } },
  { op: 'thing.add', why, thing: { name: 'Tag', fields: [{ name: 'label', type: 'text' }] } },
  { op: 'call.add', why, name: 'listTags', method: 'GET', path: '/tags', does: 'Tags.' },
  { op: 'screen.add', why, screen: { name: 'about', title: 'About', path: '/about', job: 'Tells.' } },
]);

/** operation -> [a call that works, a call that is refused, the code of the refusal] */
const CASES: Record<ModelOpName, [Record<string, unknown>, Record<string, unknown>, string]> = {
  'screen.add': [{ screen: { name: 'tag_list', title: 'Tags', path: '/tags', job: 'x' } }, { screen: { name: 'tag_list', title: 'Tags', path: '/notes', job: 'x' } }, 'clash'],
  'screen.change': [{ screen: S, set: { back: 'home' } }, { screen: S, set: { path: '/about' } }, 'clash'],
  'screen.remove': [{ screen: 'SCR-H02' }, { screen: S }, 'in_use'],
  'element.add': [{ screen: S, kind: 'part', name: 'top', text: 'Top' }, { screen: S, kind: 'button', name: 'go', set: { leads_to: 'SCR-999' } }, 'broken_reference'],
  'element.change': [{ screen: S, kind: 'button', name: 'add', set: { does: 'Adds.' } }, { screen: S, kind: 'button', name: 'gone', set: {} }, 'not_found'],
  'element.remove': [{ screen: S, kind: 'button', name: 'add' }, { screen: S, kind: 'failure', name: 'x' }, 'bad_args'],
  'test_line.add': [{ screen: S, given: 'None.', when: 'x', then: 'y' }, { screen: S, given: 'None.', when: 'x', then: 'y', rules: ['RUL-9'] }, 'broken_reference'],
  'test_line.replace': [{ screen: S, line: `${S}.tH1`, given: 'a', when: 'b', then: 'c' }, { screen: S, line: 'nope', given: 'a', when: 'b', then: 'c' }, 'not_found'],
  'layout.set': [{ screen: S, set: { zones: [zone] } }, { screen: S, set: { zones: [{ ...zone, parts: ['SCR-H01.gone'] }] } }, 'broken_reference'],
  'field.add': [{ thing: 'Note', field: { name: 'n', type: 'number' } }, { thing: 'Note', field: { name: 'n', type: 'number', required: true } }, 'bad_args'],
  'field.change': [{ thing: 'Note', field: 'text', set: { limits: '1 to 9' } }, { thing: 'Note', field: 'text', set: { refers_to: 'Gone' } }, 'broken_reference'],
  'field.remove': [{ thing: 'Tag', field: 'label' }, { thing: 'Note', field: 'text' }, 'in_use'],
  'thing.add': [{ thing: { name: 'Pen', fields: [{ name: 'ink', type: 'text' }] } }, { thing: { name: 'class', fields: [{ name: 'ink', type: 'text' }] } }, 'broken_reference'],
  'thing.remove': [{ thing: 'Tag' }, { thing: 'Note' }, 'in_use'],
  'state.set': [{ thing: 'Note', unique: [{ fields: ['text'] }], on_delete: 'refuse' }, { thing: 'Note', unique: [{ fields: ['gone'] }] }, 'broken_reference'],
  'call.add': [{ name: 'getNote', method: 'GET', path: '/notes/{id}', does: 'x', in: { id: { type: 'id', required: true } } }, { name: 'again', method: 'POST', path: '/notes', does: 'x' }, 'clash'],
  'call.change': [{ call: 'addNote', out: { total: { type: 'whole_number' } } }, { call: 'addNote', set: { path: '/notes/{id}' } }, 'broken_reference'],
  'call.remove': [{ call: 'listTags' }, { call: 'addNote' }, 'in_use'],
  'shared.add': [{ name: 'me', means: 'x', fields: { id: { type: 'id' } } }, { name: 'draft', means: 'x', fields: { id: { type: 'id' } } }, 'clash'],
  'shared.change': [{ name: 'draft', set: { kept_in: 'phone' }, drop: ['old'] }, { name: 'gone', set: {} }, 'not_found'],
  'shared.remove': [{ name: 'draft' }, { shared: 'draft' }, 'bad_args'],
  'rule.add': [{ text: 'Another.' }, { text: 'Another.', set: { calls: ['gone'] } }, 'broken_reference'],
  'rule.change': [{ rule: 'RUL-H01', set: { text: 'Longer.' } }, { rule: 'RUL-1', set: {} }, 'not_found'],
  'rule.remove': [{ rule: 'RUL-H01' }, {}, 'bad_args'],
  'journey.set': [{ journey: 'FLW-H01', set: { starts: 'here' } }, { set: { name: 'x', steps: [{ ...step, screen: 'SCR-9' }] } }, 'broken_reference'],
  'journey.remove': [{ journey: 'FLW-H01' }, { journey: 3 }, 'bad_args'],
  'message.set': [{ message: 'MSG-H01', set: { switch: 'on' } }, { set: { when: 'x' } }, 'bad_args'],
  'message.remove': [{ message: 'MSG-H01' }, {}, 'bad_args'],
  'phone.set': [{ ability: 'camera', set: { if_refused: 'later' } }, { ability: 'push', set: {} }, 'bad_args'],
  'phone.remove': [{ ability: 'camera' }, {}, 'bad_args'],
  'word.add': [{ key: 'note_list.new', text: 'New' }, { key: 'note_list.hello', text: 'Other' }, 'clash'],
  'word.set_text': [{ key: 'note_list.hello', text: 'Hi {name}' }, { key: 'note_list.hello', text: 'Hi' }, 'bad_args'],
  'word.remove': [{ key: 'note_list.hello' }, { key: 'note_list.add' }, 'in_use'],
  'look.set': [{ colours: { main: { light: '#1F5A30' } } }, { colours: { main: { light: 'green' } } }, 'bad_args'],
  'demo.set_row': [{ thing: 'Note', set: 'typical', values: { id: 'n2', text: 'Tea' } }, { thing: 'Note', set: 'typical', values: { id: 'n2', text: 5 } }, 'bad_args'],
  'demo.set_recipe': [{ thing: 'Note', more: 'Ten.' }, { thing: 'Gone', more: 'Ten.' }, 'not_found'],
  'demo.remove': [{ thing: 'Note', set: 'typical', id: 'n1' }, { thing: 'Note', set: 'all' }, 'bad_args'],
  'app.set': [{ currency: 'EUR' }, { currency: 'euro' }, 'bad_args'],
  'language.add': [{ language: 'de', words: Object.fromEntries(Object.entries(base.words.en!).map(([k, w]) => [k, `${w.text} (de)`])) }, { language: 'de', words: {} }, 'bad_args'],
  'asset.add': [{ id: 'ast_1', asset }, { id: 'ast_1', asset: { ...asset, may_ship: 'no' } }, 'bad_args'],
};

describe.each(MODEL_OPS.map((op) => [op] as const))('%s', (op) => {
  const [good, bad, refusal] = CASES[op];
  it('works, keeps every reference, and does nothing the second time', () => {
    const first = store.apply(base, [{ op, why, ...good }], code);
    expect(first).toMatchObject({ ok: true, applied: [{ op }] });
    if (!first.ok) return;
    expect(store.check(first.model)).toEqual([]);
    expect(first.touched.length).toBeGreaterThan(0);
    const again = store.apply(first.model, first.applied, code);
    expect(again).toMatchObject({ ok: true, applied: [] });
    if (again.ok) expect(again.warnings.join()).toContain('Already so');
    // the same operations on the same model give the same model: "applied again on the newest model" (design 4.11)
    const replay = store.apply(base, first.applied, code);
    expect(replay.ok && canonicalJson(replay.model)).toBe(canonicalJson(first.model));
  });
  it(`refuses with ${refusal} and leaves the model alone`, () => {
    const before = canonicalJson(base);
    const r = store.apply(base, [{ op, why, ...bad } as ModelOp], code);
    expect(r).toMatchObject({ ok: false, at: 0, code: refusal });
    expect(canonicalJson(base)).toBe(before);
  });
});

it('raises shape_version only when stored data changes shape', () => {
  const field = ok(base, [{ op: 'field.add', why, thing: 'Tag', field: { name: 'n', type: 'number' } }]);
  expect(field.shape_version).toBe((base.shape_version ?? 1) + 1);
  expect(ok(field, [{ op: 'rule.add', why, text: 'x' }]).shape_version).toBe(field.shape_version);
});

it('a random row of operations never leaves a broken reference (seeded)', () => {
  let state = 20270112;
  const random = (n: number) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return (state >>> 8) % n; };
  let model = base;
  let applied = 0;
  for (let i = 0; i < 250; i += 1) {
    const ops = Array.from({ length: 1 + random(3) }, () => {
      const op = MODEL_OPS[random(MODEL_OPS.length)]!;
      return { op, why, ...CASES[op][random(4) === 0 ? 1 : 0] } as ModelOp;
    });
    const r = store.apply(model, ops, code);
    if (!r.ok) continue;
    expect(store.check(r.model)).toEqual([]);
    expect(r.model.model_version).toBe(model.model_version + (r.applied.length ? 1 : 0));
    applied += r.applied.length;
    model = r.model;
  }
  expect(applied).toBeGreaterThan(25);
});
