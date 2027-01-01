/** The charts, the map and the mesh: the values can be heard, empty data says so calmly, a touched pin answers, and each has its plain form. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';
import { curveThrough } from '../../../../template/frontend/base/charts/curve';
import { DonutChart } from '../../../../template/frontend/base/charts/DonutChart';
import { LineChart } from '../../../../template/frontend/base/charts/LineChart';
import { MeshSurface } from '../../../../template/frontend/base/effects/MeshSurface';
import { DrawnMap } from '../../../../template/frontend/base/map/DrawnMap';
import { MapView } from '../../../../template/frontend/base/map/MapView';
import { sidesOf, spotsOf } from '../../../../template/frontend/base/map/pins';

let mockEffects = 'full';
let mockLarge = false;
let mockKey: string | undefined;
jest.mock('@theme', () => ({
  alpha: (colour: string) => colour,
  useTheme: () => ({
    dark: false, effects: mockEffects, largeText: mockLarge, reducedMotion: true, corner: 12, radius: { s: 7, m: 12, l: 20, full: 999 }, depth: 'soft', elevation: () => ({}), space: (n = 1) => n * 8, letters: () => ({}),
    // real colours, or the drawing library complains about each one
    tone: new Proxy({}, { get: (_t, name) => (name === 'card' ? '#FFFFFF' : '#336699') }),
  }),
}));
jest.mock('../../../../template/frontend/base/motion/motion', () => ({
  useMotion: () => ({ still: true, ms: 0, to: (v: number) => v, started: () => {} }),
  usePressMotion: () => ({ style: {}, handlers: { onPressIn: () => {}, onPressOut: () => {} } }),
}));
jest.mock('../../../../template/frontend/base/runtime-link', () => ({ tell: () => {}, lightTap: () => {} }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { get expoConfig() { return { android: { config: { googleMaps: { apiKey: mockKey } } } }; } } }));
jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: (p: any) => <View testID="real.map" {...p} />, Marker: (p: any) => <View testID={`marker:${p.identifier}`} {...p} /> };
});
jest.mock('expo-mesh-gradient', () => {
  const { View } = require('react-native');
  return { MeshGradientView: (p: any) => <View testID="native.mesh" {...p} /> };
});

const system = Platform.OS;
const version = Object.getOwnPropertyDescriptor(Platform, 'Version');
afterEach(() => { Platform.OS = system; if (version) Object.defineProperty(Platform, 'Version', version); });
beforeEach(() => { mockEffects = 'full'; mockLarge = false; mockKey = undefined; });
// a touch frees itself on the next frame: let that run before Jest takes its world away
afterAll(() => new Promise((done) => setTimeout(done, 50)));

const hidden = { includeHiddenElements: true };
const found = (id: string) => screen.queryAllByTestId(id, hidden).length;
const measured = (id: string, width: number) => fireEvent(screen.getByTestId(id, hidden), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 200 } } });
const phone = (os: string, release: string) => { Platform.OS = os as typeof Platform.OS; Object.defineProperty(Platform, 'Version', { configurable: true, get: () => release }); };

const months = [{ label: 'Jan', value: 4, shown: '4 visits' }, { label: 'Feb', value: 9 }, { label: 'Mar', value: 7 }, { label: 'Apr', value: 11 }, { label: 'May', value: 8 }, { label: 'Jun', value: 14 }, { label: 'Jul', value: 12, shown: '12 visits' }];
const pins = [{ id: 'n', label: 'North', latitude: 45.52, longitude: -73.6 }, { id: 's', label: 'South', latitude: 45.48, longitude: -73.55 }];

it('a line chart reads every value, writes the last one, and draws once it knows its width', async () => {
  await render(<LineChart testID="c" label="Visits" items={months} />);
  expect(screen.getByLabelText('Visits. Jan: 4 visits, Feb: 9, Mar: 7, Apr: 11, May: 8, Jun: 14, Jul: 12 visits')).toBeTruthy();
  expect(found('c.line')).toBe(0);
  await measured('c.plot', 300);
  expect([found('c.line'), found('c.last')]).toEqual([1, 1]);
  expect(screen.getAllByText('12 visits', hidden)).toHaveLength(1);
  expect(['Jan', 'Feb', 'Apr', 'Jun', 'Jul'].map((month) => screen.queryAllByText(month, hidden).length)).toEqual([1, 0, 1, 0, 1]);
});

it('very large text keeps only the two ends of the line named', async () => {
  mockLarge = true;
  await render(<LineChart testID="c" label="Visits" items={months} />);
  expect(['Jan', 'Apr', 'Jul'].map((month) => screen.queryAllByText(month, hidden).length)).toEqual([1, 0, 1]);
});

it('a chart with nothing in it says so and draws no line', async () => {
  await render(<LineChart testID="c" label="Visits" items={[]} empty="No visits yet" />);
  await measured('c.plot', 300);
  expect([found('c.line'), found('c.last'), found('c.empty')]).toEqual([0, 0, 1]);
  expect(screen.getByLabelText('Visits. No visits yet')).toBeTruthy();
});

it('the smooth line never swings past its values', () => {
  const points = [{ x: 0, y: 100 }, { x: 10, y: 10 }, { x: 20, y: 10 }, { x: 30, y: 90 }, { x: 40, y: 0 }];
  const path = curveThrough(points);
  const parts = path.split(' C').slice(1).map((part) => part.split(' ').map(Number));
  parts.forEach((part, i) => {
    const [low, high] = [Math.min(points[i]!.y, points[i + 1]!.y), Math.max(points[i]!.y, points[i + 1]!.y)];
    for (const y of [part[1]!, part[3]!]) expect(y >= low - 0.01 && y <= high + 0.01).toBe(true);
  });
  expect(parts).toHaveLength(4);
});

const hours = [{ label: 'Spin', value: 12, shown: '12 h' }, { label: 'Yoga', value: 6 }, { label: 'Swim', value: 0 }];

it('a donut has the total in the middle, a part for each value above 0 and a legend that writes them all', async () => {
  await render(<DonutChart testID="d" label="Hours" total={{ label: 'this month', shown: '18 h' }} items={hours} />);
  expect(screen.getByLabelText('Hours. this month: 18 h')).toBeTruthy();
  expect(['Spin: 12 h', 'Yoga: 6', 'Swim: 0'].map((line) => screen.queryAllByLabelText(line).length)).toEqual([1, 1, 1]);
  expect([found('d.part_1'), found('d.part_2'), found('d.part_3'), found('d.total')]).toEqual([1, 1, 0, 1]);
});

it('an empty donut is a quiet ring with the words, and no legend', async () => {
  await render(<DonutChart testID="d" label="Hours" items={[{ label: 'Spin', value: 0 }]} empty="No hours yet" />);
  expect(screen.getByLabelText('Hours. No hours yet')).toBeTruthy();
  expect([found('d.part_1'), found('d.empty'), screen.queryAllByLabelText('Spin: 0').length]).toEqual([0, 1, 0]);
});

it('pins lie by their positions: north above, east to the right, all inside the room', () => {
  const [north, south] = spotsOf(pins, 300, 200, { side: 40, top: 40, bottom: 30 });
  expect(north!.y).toBeLessThan(south!.y);
  expect(north!.x).toBeLessThan(south!.x);
  for (const { x, y } of [north!, south!]) expect(x >= 40 && x <= 260 && y >= 40 && y <= 170).toBe(true);
  expect(spotsOf([pins[0]!], 300, 200, { side: 40, top: 40, bottom: 30 })).toEqual([{ x: 150, y: 105 }]);
});

it('names that would cover each other: the second goes above, a third is left out, the chosen one comes first', () => {
  const spots = [{ x: 150, y: 100 }, { x: 152, y: 100 }, { x: 151, y: 100 }];
  expect(sidesOf(spots, [80, 80, 80], 24, 34, { width: 300, height: 200 }, -1)).toEqual(['below', 'above', null]);
  expect(sidesOf(spots, [80, 80, 80], 24, 34, { width: 300, height: 200 }, 2)[2]).toBe('below');
});

it('the drawn map shows every pin by name, and a touched one answers', async () => {
  const picked = jest.fn();
  await render(<DrawnMap testID="m" label="Studios" pins={pins} onPin={picked} />);
  await measured('m', 340);
  expect([screen.getByLabelText('North').props.testID, screen.getByLabelText('South').props.testID]).toEqual(['m:n', 'm:s']);
  expect(screen.getAllByText('South')).toHaveLength(1);
  await fireEvent.press(screen.getByTestId('m:s'));
  expect(picked).toHaveBeenCalledWith('s');
});

it('a map with no pins is drawn with the words on it', async () => {
  await render(<MapView testID="m" label="Studios" pins={[]} empty="No places yet" />);
  expect([found('m.empty'), found('real.map')]).toEqual([1, 0]);
});

it('a phone draws its own map with a marker and a readable button for each pin', async () => {
  phone('ios', '18.0');
  const picked = jest.fn();
  await render(<MapView testID="m" label="Studios" pins={pins} onPin={picked} />);
  expect([found('real.map'), found('marker:n'), found('marker:s')]).toEqual([1, 1, 1]);
  expect(screen.getByTestId('marker:n', hidden).props.title).toBe('North');
  await fireEvent(screen.getByTestId('marker:n', hidden), 'press');
  await fireEvent.press(screen.getByLabelText('South', hidden));
  expect(picked.mock.calls).toEqual([['n'], ['s']]);
});

it('Android draws the map only with its key; without one it would stop the app', async () => {
  phone('android', '35');
  await render(<MapView testID="m" label="Studios" pins={pins} />);
  expect(found('real.map')).toBe(0);
  mockKey = 'a-key';
  await render(<MapView testID="n" label="Studios" pins={pins} />);
  expect(found('real.map')).toBe(1);
});

const greeting = <MeshSurface testID="s" corner="l"><Text testID="words">hi</Text></MeshSurface>;

it('an iPhone with iOS 18 draws a real mesh behind the words', async () => {
  phone('ios', '18.2');
  await render(greeting);
  const mesh = screen.getByTestId('native.mesh', hidden);
  expect([mesh.props.colors.length, mesh.props.points.length, found('words')]).toEqual([9, 9, 1]);
});

it.each([['web', '0'], ['android', '35'], ['ios', '17.6']])('%s %s draws the mesh with gradients', async (os, release) => {
  phone(os, release);
  await render(greeting);
  expect([found('native.mesh'), found('s.mesh'), found('words')]).toEqual([0, 1, 1]);
});

it.each(['light', 'none'])('with %s effects the surface is the flat card colour', async (level) => {
  mockEffects = level;
  await render(greeting);
  expect([found('native.mesh'), found('s.mesh'), found('words')]).toEqual([0, 0, 1]);
  expect(Object.assign({}, ...[screen.getByTestId('s').props.style].flat(Infinity).filter(Boolean)).backgroundColor).toBe('#FFFFFF');
});
