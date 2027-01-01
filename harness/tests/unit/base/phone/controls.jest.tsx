/** The controls: what each says to a screen reader, what a touch or a step changes, and the still and plain forms. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Platform, Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Avatar, initialsOf } from '../../../../template/frontend/base/controls/Avatar';
import { Celebrate } from '../../../../template/frontend/base/controls/Celebrate';
import { Pager } from '../../../../template/frontend/base/controls/Pager';
import { ProgressRing } from '../../../../template/frontend/base/controls/ProgressRing';
import { Rating } from '../../../../template/frontend/base/controls/Rating';
import { Segmented } from '../../../../template/frontend/base/controls/Segmented';
import { readable } from '../../../../template/frontend/base/controls/shared';
import { Slider } from '../../../../template/frontend/base/controls/Slider';
import { Stepper } from '../../../../template/frontend/base/controls/Stepper';
import { Row } from '../../../../template/frontend/base/layout/pieces';

let mockEffects = 'full';
let mockStill = false;
let mockLarge = false;
const mockSaid: string[] = [];
let mockTones: Record<string, string> = {};
jest.mock('@theme', () => ({
  alpha: (colour: string) => colour,
  useTheme: () => ({
    dark: false, effects: mockEffects, largeText: mockLarge, reducedMotion: mockStill, textScale: 1, motion: { confirm: { ms: 300, easing: 'ease-out' } },
    corner: 12, radius: { s: 7, m: 12, l: 20, full: 999 }, buttonCorner: 12, depth: 'soft', elevation: () => ({}), space: (n = 1) => n * 8, letters: () => ({}),
    tone: new Proxy({}, { get: (_, role: string) => mockTones[role] ?? '#123456' }),
  }),
}));
jest.mock('../../../../template/frontend/base/runtime-link', () => ({
  tell: (text: string) => mockSaid.push(text), moving: () => () => {}, lightTap: () => {}, onServer: (path: string) => path,
}));

const system = Platform.OS;
afterEach(() => { Platform.OS = system; });
beforeEach(() => { mockEffects = 'full'; mockStill = false; mockLarge = false; mockTones = {}; mockSaid.length = 0; });
const hidden = { includeHiddenElements: true };
const get = (id: string) => screen.getByTestId(id, hidden);
const found = (id: string) => screen.queryAllByTestId(id, hidden).length;
const press = (id: string) => fireEvent.press(get(id));
/** what a screen reader says: the host element keeps it under either name */
const said = (id: string) => get(id).props.accessibilityLabel ?? get(id).props['aria-label'];
/** gestures need the root that the app's shell gives them */
const rooted = (part: ReactElement) => render(<GestureHandlerRootView>{part}</GestureHandlerRootView>);
const step = (id: string, actionName: 'increment' | 'decrement') => fireEvent(get(id), 'accessibilityAction', { nativeEvent: { actionName } });

const times = [{ value: 'am', label: 'Morning' }, { value: 'pm', label: 'Evening' }];

it('a segmented control says which is chosen and changes only on another choice', async () => {
  const change = jest.fn();
  await render(<Segmented testID="t" label="Time" options={times} value="am" onChange={change} />);
  expect([get('t:am').props.role, said('t')]).toEqual(['radio', 'Time']);
  expect(get('t:am')).toBeChecked();
  expect(get('t:pm')).not.toBeChecked();
  await press('t:am');
  await press('t:pm');
  expect(change.mock.calls).toEqual([['pm']]);
});

it('a blocked segmented control says why and changes nothing', async () => {
  const change = jest.fn();
  await render(<Segmented testID="t" label="Time" options={times} value="am" onChange={change} blocked="The day is full" />);
  await press('t:pm');
  expect(change).not.toHaveBeenCalled();
  expect(mockSaid).toEqual(['The day is full']);
  expect(screen.getByTestId('t.not_1')).toBeTruthy();
});

it('once the choices have their places, one piece lies behind the chosen one', async () => {
  await render(<Segmented testID="t" label="Time" options={times} value="am" onChange={() => {}} />);
  expect(found('t.piece')).toBe(0);
  await fireEvent(get('t:am').parent!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 44 } } });
  expect(found('t.piece')).toBe(1);
});

it('an avatar shows initials and is named', async () => {
  expect([initialsOf('asha rao'), initialsOf('Maria de la Cruz'), initialsOf('Ben'), initialsOf('(Dr.) Jo Li'), initialsOf('  ')]).toEqual(['AR', 'MC', 'B', 'DL', '']);
  await render(<Avatar testID="a" name="Asha Rao" />);
  expect(screen.getByText('AR', hidden)).toBeTruthy();
  expect([get('a').props.role, said('a')]).toEqual(['img', 'Asha Rao']);
});

it('an avatar with onPress is a button', async () => {
  const pressed = jest.fn();
  await render(<Avatar testID="a" name="Asha Rao" label="Your profile" onPress={pressed} />);
  await press('a');
  expect([get('a').props.role, pressed.mock.calls.length]).toEqual(['button', 1]);
});

it('letters keep the main colour only where it can be read', () => {
  expect(readable('#7A2E0E', '#FFFFFF', 0.13, '#111111')).toBe('#7A2E0E');
  expect(readable('#FFE04D', '#FFFFFF', 0.13, '#111111')).toBe('#706429'); // the same yellow, darkened
  expect(readable('#FFFFFF', '#FFFFFF', 0.13, '#EEEEEE')).toBe('#EEEEEE'); // nothing reads: the plain ink
});

it('a ring says how far it is, never past its ends', async () => {
  await render(<ProgressRing testID="r" label="Classes" value={1.4} words="6 of 10" />);
  expect(get('r')).toHaveAccessibilityValue({ min: 0, max: 100, now: 100, text: '6 of 10' });
  expect([get('r').props.role, said('r')]).toEqual(['progressbar', 'Classes']);
});

it('a stepper stays between its ends and names its two buttons', async () => {
  const change = jest.fn();
  await render(<Stepper testID="s" label="Guests" value={1} min={1} max={2} onChange={change} lessLabel="One fewer" moreLabel="One more" shown={(v) => `${v} guests`} />);
  expect([said('s.less'), said('s.more'), said('s.value')]).toEqual(['One fewer', 'One more', 'Guests: 1 guests']);
  expect(get('s.less')).toBeDisabled();
  await press('s.less');
  await press('s.more');
  expect(change.mock.calls).toEqual([[2]]);
});

it('a slider is adjustable: it steps, stops at its ends and keeps to its steps', async () => {
  const change = jest.fn();
  await rooted(<Slider testID="p" label="Price" value={95} step={10} onChange={change} shown={(v) => `$${v}`} />);
  expect(get('p')).toHaveAccessibilityValue({ min: 0, max: 100, now: 95, text: '$95' });
  expect([get('p').props.role, said('p')]).toEqual(['slider', 'Price']);
  await step('p', 'increment');
  await step('p', 'decrement');
  expect(change.mock.calls).toEqual([[100], [90]]);
});

it('in the browser a slider takes the keyboard', async () => {
  Platform.OS = 'web';
  const change = jest.fn();
  await rooted(<Slider testID="p" label="Price" value={40} step={5} onChange={change} />);
  for (const key of ['ArrowRight', 'ArrowLeft', 'PageUp', 'Home', 'End', 'a']) await fireEvent(get('p'), 'keyDown', { key, preventDefault: () => {} });
  expect(get('p').props.tabIndex).toBe(0);
  expect(change.mock.calls).toEqual([[45], [35], [50], [0], [100]]);
});

it('a blocked slider says why', async () => {
  const change = jest.fn();
  await rooted(<Slider testID="p" label="Price" value={40} onChange={change} blocked="Set by the studio" />);
  await step('p', 'increment');
  expect([change.mock.calls.length, mockSaid[0], found('p.not_1')]).toEqual([0, 'Set by the studio', 1]);
});

it('stars to read are one picture with words; stars to set are five choices', async () => {
  await render(<Rating testID="r" label="Rating" value={4.6} shown="4.6 (128)" />);
  expect([get('r').props.role, said('r'), found('r:1')]).toEqual(['img', 'Rating: 4.6 (128)', 0]);
  const change = jest.fn();
  await render(<Rating testID="s" label="Rate it" value={2} onChange={change} starLabel={(n) => `${n} stars`} />);
  expect(get('s:2')).toBeChecked();
  expect(get('s:3')).not.toBeChecked();
  expect(said('s:5')).toBe('5 stars');
  await press('s:4');
  expect(change.mock.calls).toEqual([[4]]);
});

it('a pager names its pages, and a dot goes to its page', async () => {
  const change = jest.fn();
  await render(
    <Pager testID="g" label="News" value={0} onChange={change} pageLabel={(n, of) => `${n} of ${of}`}>
      <Text>one</Text><Text>two</Text><Text>three</Text>
    </Pager>,
  );
  expect([get('g:0').props.role, said('g:1'), found('g:2'), found('g:3')]).toEqual(['tab', '2 of 3', 1, 0]);
  expect(get('g:0')).toBeSelected();
  await press('g:2');
  expect(change.mock.calls).toEqual([[2]]);
});

it('a swipe tells the page it came to', async () => {
  const change = jest.fn();
  await render(
    <Pager testID="g" label="News" value={0} gap={0} onChange={change} pageLabel={(n, of) => `${n} of ${of}`}>
      <Text>one</Text><Text>two</Text>
    </Pager>,
  );
  await fireEvent(get('g'), 'layout', { nativeEvent: { layout: { width: 300 } } });
  await fireEvent.scroll(get('g.pages'), { nativeEvent: { contentOffset: { x: 290, y: 0 }, contentSize: { width: 600, height: 100 }, layoutMeasurement: { width: 300, height: 100 } } });
  expect(change.mock.calls).toEqual([[1]]);
});

it('one page has no dots', async () => {
  await render(<Pager testID="g" label="News" value={0} onChange={() => {}} pageLabel={(n) => `${n}`}><Text>one</Text></Pager>);
  expect(found('g:0')).toBe(0);
});

const party = (when: boolean) => <Celebrate testID="c" when={when} label="Booked" title="You are booked" />;

it('the moment is not there until its time, then says what happened', async () => {
  const view = await render(party(false));
  expect([found('c'), mockSaid.length]).toEqual([0, 0]);
  await view.rerender(party(true));
  expect([found('c'), found('c.wave'), screen.queryAllByText('You are booked').length]).toEqual([1, 1, 1]);
  expect(mockSaid).toEqual(['Booked']);
});

it.each([['full', true], ['none', false], ['light', false]])('with %s effects and reduced motion %s the finished picture stands, without a burst', async (effects, still) => {
  mockEffects = effects as string;
  mockStill = still as boolean;
  await render(party(true));
  expect([found('c'), found('c.wave'), found('c.halo'), mockSaid[0]]).toEqual([1, 0, 1, 'Booked']);
});

it('the signs of a stepper stay readable when the main colour is light', async () => {
  mockTones = { main: '#F2C200', card: '#FFFFFF', onGround: '#1C1C1E', quiet: '#6B6B6B' };
  await render(<Stepper testID="n" label="How many" value={2} onChange={() => {}} lessLabel="Fewer" moreLabel="More" />);
  const drawn = JSON.stringify(screen.toJSON());
  expect(drawn).not.toContain('#F2C200');
  expect(drawn).toContain(readable('#F2C200', '#FFFFFF', 0, '#1C1C1E'));
});

it('a row can be only as wide as what is in it', async () => {
  await render(<Row testID="tag" self="start"><Text>Booked</Text></Row>);
  expect(get('tag')).toHaveStyle({ alignSelf: 'flex-start' });
});
