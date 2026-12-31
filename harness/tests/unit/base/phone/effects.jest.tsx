/** The effect parts: drawn with full effects (on the phone and in the browser preview), a finished plain form on slow phones and on request; glass is plain on Android. */
import { render, screen } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';
import { GlassSurface } from '../../../../template/frontend/base/effects/GlassSurface';
import { GradientSurface } from '../../../../template/frontend/base/effects/GradientSurface';
import { BarChart } from '../../../../template/frontend/base/media/BarChart';

let mockEffects = 'full';
let mockLiquid = false;
jest.mock('@theme', () => ({
  useTheme: () => ({
    dark: false, effects: mockEffects, largeText: false, corner: 12, radius: { s: 7, m: 12, l: 20, full: 999 }, buttonCorner: 12, depth: 'soft', elevation: () => ({}), space: (n = 1) => n * 8, letters: () => ({}),
    tone: new Proxy({}, { get: (_t, name) => `tone-${String(name)}` }),
  }),
}));
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: (p: any) => <View testID="gradient" {...p} /> };
});
jest.mock('expo-blur', () => {
  const { View } = require('react-native');
  return { BlurView: (p: any) => <View testID="blur" {...p} /> };
});
jest.mock('expo-glass-effect', () => {
  const { View } = require('react-native');
  return { GlassView: (p: any) => <View testID="glass" {...p} />, isLiquidGlassAvailable: () => mockLiquid };
});

const system = Platform.OS;
afterEach(() => { Platform.OS = system; });
beforeEach(() => { mockEffects = 'full'; mockLiquid = false; });
const hidden = { includeHiddenElements: true };
const found = (id: string) => screen.queryAllByTestId(id, hidden).length;
const flat = (id: string) => Object.assign({}, ...[screen.getByTestId(id, hidden).props.style].flat(Infinity).filter(Boolean)) as Record<string, unknown>;

it('a gradient runs between two tones of the look, with what is on it', async () => {
  await render(<GradientSurface testID="s" from="main" to="second" corner pad={2}><Text testID="words">hi</Text></GradientSurface>);
  expect(screen.getByTestId('gradient', hidden).props.colors).toEqual(['tone-main', 'tone-second']);
  expect(found('words')).toBe(1);
  expect(flat('s')).toMatchObject({ backgroundColor: 'tone-main', borderRadius: 12, padding: 16, overflow: 'hidden' });
});

it.each(['light', 'none'])('with %s effects the gradient is its first tone, flat, and nothing is lost', async (level) => {
  mockEffects = level;
  await render(<GradientSurface testID="s" from="main" to="second"><Text testID="words">hi</Text></GradientSurface>);
  expect([found('gradient'), found('words'), flat('s').backgroundColor]).toEqual([0, 1, 'tone-main']);
});

it('on an iPhone the surface is blur, or glass where the phone has it, over no flat colour', async () => {
  Platform.OS = 'ios';
  await render(<GlassSurface testID="s"><Text testID="words">hi</Text></GlassSurface>);
  expect([found('blur'), found('glass'), found('words'), flat('s').backgroundColor]).toEqual([1, 0, 1, undefined]);
  mockLiquid = true;
  await render(<GlassSurface testID="t"><Text>hi</Text></GlassSurface>);
  expect(found('glass')).toBe(1);
});

it('the browser preview draws the blur too', async () => {
  Platform.OS = 'web';
  await render(<GlassSurface testID="s"><Text testID="words">hi</Text></GlassSurface>);
  expect([found('blur'), found('words'), flat('s').backgroundColor]).toEqual([1, 1, undefined]);
});

it.each([['android', 'full'], ['ios', 'light'], ['ios', 'none'], ['web', 'light']])('%s with %s effects gets a plain card with a line', async (os, level) => {
  Platform.OS = os as typeof Platform.OS;
  mockEffects = level;
  mockLiquid = true;
  await render(<GlassSurface testID="s"><Text testID="words">hi</Text></GlassSurface>);
  expect([found('blur'), found('glass'), found('words')]).toEqual([0, 0, 1]);
  expect(flat('s')).toMatchObject({ backgroundColor: 'tone-card', borderWidth: 1, borderColor: 'tone-line' });
});

it('a small chart draws each value to the scale of the largest, and reads it out', async () => {
  await render(<BarChart testID="c" label="Orders" height={100} items={[{ label: 'Mon', value: 5, shown: '5 orders' }, { label: 'Tue', value: 10 }, { label: 'Wed', value: 0 }]} />);
  expect([flat('c.bar_1').height, flat('c.bar_2').height, flat('c.bar_3').height]).toEqual([50, 100, 0]);
  expect(screen.getByLabelText('Mon: 5 orders')).toBeTruthy();
  expect(screen.getByLabelText('Tue: 10')).toBeTruthy();
});
