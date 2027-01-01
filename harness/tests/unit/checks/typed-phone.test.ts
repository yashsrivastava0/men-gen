/** Which typed checks of real phone conditions a screen gets (TC-18 dark mode, TC-19 a refused permission). */
import { describe, expect, it } from 'vitest';
import { typedSpec } from '../../../src/checks/typed/index.ts';
import type { PhoneRecord } from '../../../src/contracts/index.ts';
import { loadReferenceModel } from '../../fixtures/reference-app/assemble.ts';

const record = (screens: string[]): PhoneRecord => ({ id: '', asked_when: '', asks_with: 'Why.', if_refused: '', iphone: '', android: '', expo_part: '', screens });

describe('typed checks under real phone conditions', () => {
  it('gives every screen the dark-mode check, and no refusal check to a screen that asks for nothing', async () => {
    const text = typedSpec(await loadReferenceModel(), 'SCR-002');
    expect(text).toContain('test("TC-18 SCR-002 keeps its text readable in dark mode"');
    expect(text).toContain('await inDarkMode(phone, async (p) => { await enoughContrast(p); });');
    expect(text).not.toContain('TC-19');
  });

  it('refuses what the screen asks for, once for each permission, for the screen and for each of its touches', async () => {
    const model = await loadReferenceModel();
    model.phone = { push_local: record(['SCR-003']), notifications: record(['SCR-003']), place: record(['SCR-003']), photos: record(['SCR-003']), camera: record(['SCR-001']) };
    const text = typedSpec(model, 'SCR-003');
    const titles = [...text.matchAll(/test\("(TC-19 [^"]+)"/g)].map((m) => m[1]);
    expect(titles).toEqual(['location', 'push_remote'].flatMap((permission) => [
      `TC-19 SCR-003 stands when ${permission} is refused`,
      `TC-19 SCR-003.borrow answers when ${permission} is refused`,
      `TC-19 SCR-003.give_back answers when ${permission} is refused`,
    ]));
    // the action's own state, then the everyday world, then a mode: as every other check of a button (TC-05)
    expect(text).toContain('const phone = await start(world, ["borrow","typical","free"], {"location":"denied"});');
    expect(text).toContain('() => start(world, ["borrow","typical","free"], {"location":"granted"})');
    expect(text).toContain("import { atSmallAndLargeText, ");
    expect(text).toMatch(/import \{[^}]*refusalIsAnswered, standsRefused[^}]*\} from '..\/..\/runtime\/testing\/typed';/);
    expect(typedSpec(model, 'SCR-002')).not.toContain('TC-19');
  });
});

describe('typed checks of a button that needs something first', () => {
  it('types what the button sends, and presses what stays on the screen before a button that is not there yet', async () => {
    const model = await loadReferenceModel();
    const screen = model.screens['SCR-003']!;
    screen.inputs = { 'SCR-003.pin': { label: 'PIN', word: '', what: 'PIN', type: 'text', required: true, limits: 'Exactly 4 digits', starts_as: 'empty', when_wrong: '', kept: '', writes: '', by: 'book' } };
    const [first, second] = Object.entries(screen.actions).filter(([, a]) => a.call);
    first![1].leads_to = 'SCR-003';
    second![1].sends = { ...second![1].sends, pin: 'typed.pin' };
    const text = typedSpec(model, 'SCR-003');
    const at = (key: string): string => (key.startsWith('SCR-003.') ? key : `SCR-003.${key}`);
    expect(text).toContain('await phone.type("SCR-003.pin", "1234");'); // TC-03 types digits where only digits go in
    expect(text).toContain(`await ready(phone, "SCR-003.pin", [], [`); // an input may show only after a step
    expect(text).toContain(`await ready(phone, "${at(second![0])}", [["SCR-003.pin","1234"]], [["${at(first![0])}",[]]]);`);
    expect(text).toContain('async function ready(phone: Phone');
  });
});

describe('typed checks of a mode with nothing to show', () => {
  it('ask only for the parts of the mode while loading or failed, and never try buttons in that world', async () => {
    const model = await loadReferenceModel();
    const screen = model.screens['SCR-003']!;
    screen.modes = { error: { when: 'x', by: 'book' }, free: { when: 'y', by: 'book' } } as unknown as typeof screen.modes;
    screen.parts = { 'SCR-003.title': { ...Object.values(screen.parts)[0]!, modes: [], missing: '', in_place_of: '', sources: ['getItem.title'] }, 'SCR-003.gone_note': { ...Object.values(screen.parts)[0]!, modes: ['error'], missing: '', in_place_of: '', sources: [] } };
    const text = typedSpec(model, 'SCR-003');
    expect(text).toMatch(/TC-02 SCR-003\.mode\.error [^\n]*\n[^\n]*\n\s*await everyPartDrawn\(phone, \["SCR-003\.gone_note"\]/);
    expect(text).not.toContain('["borrow","typical","error"]');
    expect(text).toContain('await startAt(world, "SCR-003.borrow", ["borrow","typical","free"]);'); // the first world that shows the button
    expect(text).toContain('["borrow","typical","free"]');
  });
});
