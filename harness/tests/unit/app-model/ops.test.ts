/** Named operations: all or none, safe to repeat, refused with a reason (design 2.6). */
import { describe, expect, it } from 'vitest';
import { opHelp } from '../../../src/app-model/index.ts';
import { MODEL_OPS, type ModelOp } from '../../../src/contracts/index.ts';
import { building, ok, seedOps, small, store, why, wish } from './fixture.ts';

describe('operations', () => {
  it('has help for every named operation', () => expect(opHelp.map((h) => h.op)).toEqual([...MODEL_OPS]));
  it('shows the whole shape of the look in the help and in a refusal, and that example works as it is (a real model was refused 8 times)', () => {
    const { example } = opHelp.find((h) => h.op === 'look.set')!;
    const artist = { ...building, actor: 'art-director' as const };
    const look = ok(small, [example as ModelOp], artist).look;
    expect([look.character.in_short, look.fonts.map((f) => f.family), look.motion[0]!.easing, look.parts['ItemRow']!.looks].every((v) => v.length > 0)).toBe(true);
    const r = store.apply(small, [{ op: 'look.set', why, character: 7 }], artist);
    expect(r).toMatchObject({ ok: false, code: 'bad_args' });
    if (!r.ok) for (const shape of ['"in_short"', '"must_not"', '"line_height"', '"without_motion"', '"looks"']) expect(r.why).toContain(shape);
  });
  it('leaves every reference resolved and raises the version once for one call', () => {
    expect(store.check(small)).toEqual([]);
    expect(small.model_version).toBe(2);
  });
  it('does nothing the second time and says so', () => {
    const again = store.apply(small, seedOps, wish);
    expect(again).toMatchObject({ ok: true, applied: [], touched: [] });
    if (again.ok) { expect(again.warnings).toHaveLength(5); expect(again.model.model_version).toBe(2); }
  });
  it('a new input of a form is sent by its button as soon as the call takes it, in either order', () => {
    const takes = { op: 'call.change', why, call: 'addNote', in: { pages: { type: 'whole_number' } } } as ModelOp;
    const typed = { op: 'element.add', why, screen: 'SCR-H01', kind: 'input', name: 'pages', text: 'Pages' } as ModelOp;
    for (const ops of [[takes, typed], [typed, takes]]) {
      const made = ok(small, ops);
      expect(made.screens['SCR-H01']!.actions['SCR-H01.add']!.sends).toEqual({ text: 'typed.text', pages: 'typed.pages' });
      expect(store.check(made)).toEqual([]);
    }
  });
  it('a `set` with several mistakes hears all of them at once, with an example of that kind', () => {
    const r = store.apply(small, [{ op: 'element.add', why, screen: 'SCR-H01', kind: 'part', name: 'cups', set: { sources: 'getNote.cups', does: 'Shows the cups' } } as ModelOp], wish);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.why).toContain('sources: ');
    expect(r.why).toContain('"does"');
    expect(r.why).toContain('"sources":["getOrder.cups"]');
  });
  it('applies all or none', () => {
    const r = store.apply(small, [{ op: 'rule.add', why, text: 'Two.' }, { op: 'field.add', why, thing: 'Nope', field: { name: 'a', type: 'text' } }], wish);
    expect(r).toMatchObject({ ok: false, at: 1, code: 'not_found' });
    expect(Object.keys(small.rules)).toHaveLength(1);
  });
  it('refuses a clash, an unknown argument, a removal while building and an actor without the right', () => {
    expect(store.apply(small, [{ op: 'field.add', why, thing: 'Note', field: { name: 'text', type: 'number' } }], building)).toMatchObject({ ok: false, code: 'clash' });
    const r = store.apply(small, [{ op: 'field.add', why, thing: 'Note', field: { name: 'x', type: 'text', size: 3 } }], building);
    expect(r).toMatchObject({ ok: false, code: 'bad_args' });
    if (!r.ok) expect(r.why).toContain('refers_to');
    expect(store.apply(small, [{ op: 'call.remove', why, call: 'addNote' }], building)).toMatchObject({ ok: false, code: 'add_only' });
    expect(store.apply(small, [{ op: 'rule.add', why, text: 'x' }], { ...building, actor: 'art-director' })).toMatchObject({ ok: false, code: 'not_allowed' });
  });
  it('refuses to remove what is in use unless the call also handles its users, and never gives an ID twice', () => {
    const r = store.apply(small, [{ op: 'call.remove', why, call: 'addNote' }], wish);
    expect(r).toMatchObject({ ok: false, code: 'in_use' });
    if (!r.ok) expect(r.why).toContain('SCR-H01.add');
    const gone = ok(small, [{ op: 'call.remove', why, call: 'addNote' }, { op: 'element.remove', why, screen: 'SCR-H01', kind: 'button', name: 'add' }, { op: 'rule.remove', why, rule: 'RUL-H01' }]);
    expect(gone.removed).toContain('RUL-H01');
    expect(Object.keys(ok(gone, [{ op: 'rule.add', why, text: 'New.' }]).rules)).toEqual(['RUL-H02']);
  });
  it('changes a book fact only inside a change of the user', () => {
    const book = structuredClone(small);
    book.rules['RUL-H01']!.by = 'book';
    const change: ModelOp[] = [{ op: 'rule.change', why, rule: 'RUL-H01', set: { text: 'Other.' } }];
    expect(store.apply(book, change, { ...wish, user_change: false })).toMatchObject({ ok: false, code: 'book_fact' });
    expect(ok(book, change).rules['RUL-H01']).toMatchObject({ text: 'Other.', by: 'chg_1' });
  });
  it('lets the rules worker set store facts of a book call and nothing else', () => {
    const book = structuredClone(small);
    book.calls.addNote!.by = 'book';
    const rules = { ...building, actor: 'rules' as const };
    expect(ok(book, [{ op: 'call.change', why, call: 'addNote', set: { repeat: 'state', time_limit_ms: 5000 } }], rules).calls.addNote).toMatchObject({ repeat: 'state', by: 'book' });
    expect(store.apply(book, [{ op: 'call.change', why, call: 'addNote', set: { does: 'x' } }], rules)).toMatchObject({ ok: false, code: 'not_allowed' });
  });
  it('refuses a colour that cannot be read', () => {
    expect(store.apply(small, [{ op: 'look.set', why, colours: { on_main: { light: '#226644' } } }], { ...wish, actor: 'art-director' })).toMatchObject({ ok: false, code: 'contrast' });
  });
  it('names every pair the gate would refuse, and takes two names for the same quiet letters', () => {
    const director = { ...building, actor: 'art-director' as const };
    const two = (light: string, dark: string) => ({ light, dark });
    const colours = { ground: two('#FAF1DC', '#13271E'), card: two('#FFFDF6', '#1D3529'), text: two('#24170F', '#F6ECD6') };
    const same = { quiet_text: two('#66564A', '#C9BBA5'), quiet: two('#66564A', '#C9BBA5') };
    expect(ok(small, [{ op: 'look.set', why, colours: { ...colours, ...same } }], director).look.colours['quiet']).toMatchObject(same.quiet);
    const no = store.apply(small, [{ op: 'look.set', why, colours: { ...colours, ...same, quiet: two('#EEE1BE', '#1A2A22') } }], director);
    expect(no).toMatchObject({ ok: false, code: 'contrast' });
    if (!no.ok) expect(no.why).toMatch(/quiet #EEE1BE on ground.*quiet #1A2A22 on card.*names of letters/s);
  });
  it('refuses a font family the app cannot draw, with the list, and keeps the right spelling of one it can', () => {
    const director = { ...wish, actor: 'art-director' as const };
    const fonts = (family: string) => [{ op: 'look.set' as const, why, fonts: [{ role: 'body', family, points: 17, weight: 400, line_height: 1.4, note: '' }] }];
    const no = store.apply(small, fonts('Georgia'), director);
    expect(no).toMatchObject({ ok: false, code: 'font_missing' });
    if (!no.ok) expect(no.why).toMatch(/no font "Georgia".*Inter.*Young Serif.*system-ui/s);
    expect(ok(small, fonts('young serif'), director).look.fonts[0]!.family).toBe('Young Serif');
    expect(ok(small, fonts('system-ui'), director).look.fonts[0]!.family).toBe('system-ui');
    expect(opHelp.find((h) => h.op === 'look.set')!.about).toContain('Bricolage Grotesque (');
  });
  it('takes a look whose meaning is clear in another shape, and keeps it in the shape of the record', () => {
    const director = { ...wish, actor: 'art-director' as const };
    const first = store.apply(small, [
      { op: 'look.set', why, character: 'A quiet counter.', fonts: { title: { family: 'Young Serif', size: 24 }, body: 'Commissioner' } },
      { op: 'look.set', why, motion: { press: { ms: 100 }, enter: { duration_ms: '240', how_fast: 'slow, ease-in-out' } }, parts: { ItemRow: 'a hairline' } },
    ], director);
    if (!first.ok) throw new Error(first.why);
    const { look } = first.model;
    expect(look.character.in_short).toBe('A quiet counter.');
    expect(look.fonts).toEqual([
      { role: 'title', family: 'Young Serif', points: 24, weight: 600, line_height: 1.25, note: '' },
      { role: 'body', family: 'Commissioner', points: 16, weight: 400, line_height: 1.45, note: '' },
    ]);
    expect(look.motion.map((m) => [m.name, m.duration_ms, m.easing])).toEqual([['press', 100, 'ease-out'], ['enter', 240, 'ease-in-out']]);
    expect(look.motion.every((m) => m.how_fast && m.without_motion)).toBe(true);
    expect(look.parts['ItemRow']).toEqual({ looks: 'a hairline', states: '' });
    // what is kept is the record's shape, so the gate's replay on the newest model gives the same
    expect(ok(small, first.applied, director).look).toEqual(look);
    expect(store.apply(small, [{ op: 'look.set', why, fonts: 'something nice' }], director)).toMatchObject({ ok: false, code: 'bad_args' });
  });
  it('takes the sign of the icon however it is written, and refuses one the library lacks with others like it', () => {
    const director = { ...building, actor: 'art-director' as const };
    expect(ok(small, [{ op: 'look.set', why, app_icon: 'CupSoda' }], director).look.app_icon).toBe('cup-soda');
    const no = store.apply(small, [{ op: 'look.set', why, app_icon: 'coffee-machine-3000' }], director);
    expect(no).toMatchObject({ ok: false, code: 'bad_args' });
    if (!no.ok) expect(no.why).toMatch(/Like it: .*coffee/);
  });
  it('takes the top of a main place and the bar as words or as values, and keeps what was not named', () => {
    const director = { ...building, actor: 'art-director' as const };
    const said = ok(small, [{ op: 'look.set', why, top: 'a band with checks', bar: 'a floating pill' } as unknown as ModelOp], director).look;
    expect([said.top, said.bar]).toEqual([{ style: 'band', pattern: 'checks' }, { form: 'floating', mark: 'pill' }]);
    const more = ok(ok(small, [{ op: 'look.set', why, top: { style: 'band', pattern: 'rays', strength: 0.1 } }], director), [{ op: 'look.set', why, top: { strength: 0.2 } } as unknown as ModelOp], director).look;
    expect(more.top).toEqual({ style: 'band', pattern: 'rays', strength: 0.2 });
    expect(ok(small, [{ op: 'look.set', why, top: 'plain' } as unknown as ModelOp], director).look.top).toEqual({ style: 'plain' });
    expect(store.apply(small, [{ op: 'look.set', why, top: { style: 'band', strength: 3 } }], director)).toMatchObject({ ok: false, code: 'bad_args' });
  });
});
