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
