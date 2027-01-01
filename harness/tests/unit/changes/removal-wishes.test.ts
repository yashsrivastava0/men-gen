/** Removal by the fixed rules: a button is not taken out when the wish names a screen, or says to keep it. */
import { describe, expect, it } from 'vitest';
import type { ChangeRecord } from '../../../src/contracts/index.ts';
import { readByRules } from '../../../src/changes/wishes/read-wish.ts';
import { smallModel } from './fakes.ts';

/** "Two page" is "Settings" here, and the button of the first page says the same. */
function app() {
  const model = smallModel();
  model.screens['SCR-002']!.title = 'Settings';
  model.words['en']!['SCR-001.save']!.text = 'Settings';
  return model;
}
const read = (wish: string, model = app()) => readByRules({ wish, at_screen: null, at_element: null } as ChangeRecord, model, null);

describe('what the rules take out', () => {
  it('still takes out the button that is asked for', () => {
    expect(read('remove the "Settings" button').operations).toEqual([expect.objectContaining({ op: 'element.remove', screen: 'SCR-001' })]);
  });

  it.each(['remove the screen "Settings"', 'delete the whole page called "Settings"'])('%s: the screen is meant, and that is asked first', (wish) => {
    expect(read(wish)).toMatchObject({ kind: 'remove_screen', screens: ['SCR-002'], operations: [{ op: 'screen.remove', screen: 'SCR-002' }] });
  });

  it('a screen there is no such title for takes no button with it', () => {
    expect(read('remove the screen "Save box"').operations).toEqual([]);
  });

  it.each(['don\'t remove "Save box"', 'Please do not ever delete "Save box".', 'don’t delete the Settings screen'])('%s: nothing goes, a person is asked', (wish) => {
    const reading = read(wish);
    expect(reading.operations).toEqual([]);
    expect(reading.kind).not.toBe('remove_screen');
    expect(reading.question?.options).toContain('Leave it as it is');
  });
});
