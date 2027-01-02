/** "This reverses your change in v4" is said only when the same thing is set again. */
import { expect, it } from 'vitest';
import type { ModelOp } from '../../../src/contracts/index.ts';
import { targetsOf } from '../../../src/changes/wishes/targets.ts';

const meets = (a: object, b: object) => targetsOf(a as ModelOp).some((t) => targetsOf(b as ModelOp).includes(t));
const colour = (name: string) => ({ op: 'look.set', colours: { [name]: { light: '#000000', dark: '#FFFFFF' } }, why: 'x' });
const menu = (kind: string) => ({ op: 'look.set', navigation: { kind }, why: 'y' });

it.each([
  ['another menu and a colour', menu('hub'), colour('main'), false],
  ['two colours', colour('ground'), colour('main'), false],
  ['the same colour', colour('main'), colour('main'), true],
  ['two menus', menu('hub'), menu('side-menu'), true],
  ['two fields of a thing', { op: 'field.add', thing: 'Order', field: { name: 'sugars' } }, { op: 'field.add', thing: 'Order', field: { name: 'ice' } }, false],
  ['two rows', { op: 'demo.set_row', thing: 'Drink', values: { id: 'a' } }, { op: 'demo.set_row', thing: 'Drink', values: { id: 'b' } }, false],
  ['two calls', { op: 'call.change', call: 'getOrder' }, { op: 'call.change', call: 'placeOrder' }, false],
  ['the same words', { op: 'word.set_text', key: 'a.b', text: 'One' }, { op: 'word.set_text', key: 'a.b', text: 'Two' }, true],
  ['two layouts of a screen', { op: 'layout.set', screen: 'SCR-1', choose: 'A' }, { op: 'layout.set', screen: 'SCR-1', choose: 'B' }, true],
])('%s', (_what, a, b, same) => expect(meets(a, b)).toBe(same));

it('a value of the look that was only written again is no change', () => {
  const before = { corner: 14, navigation: { kind: 'bottom-bar', places: [] }, colours: { main: { light: '#111111', dark: '#EEEEEE' } } };
  const whole = { op: 'look.set', corner: 20, navigation: { kind: 'bottom-bar' }, colours: { main: { light: '#111111' }, line: { light: '#222222' } }, why: 'nicer' } as unknown as ModelOp;
  expect(targetsOf(whole, before)).toEqual(['look corner', 'look colours.line']);
  expect(targetsOf(whole)).toContain('look navigation.kind'); // the look of before is not known
});
