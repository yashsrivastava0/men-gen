/** Which bar the shell draws: the app's own only when it draws the places, else the ready one, so that there are always tabs. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text, View } from 'react-native';
import { barFor, MainBar } from '../../../../template/runtime/shell/MainPlaces';

const mockJump = jest.fn();

// the kit of a practice build: its PlaceBar draws the words it is given, and no place
jest.mock('@kit', () => {
  const { createElement } = require('react');
  const { Text: Words } = require('react-native');
  return { __esModule: true, PlaceBar: ({ text }: { text?: string }) => createElement(Words, { testID: 'practice.bar' }, text) };
});
jest.mock('expo-router', () => ({ Tabs: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@theme', () => ({
  useTheme: () => ({ tone: new Proxy({}, { get: () => '#000000' }), space: (n = 1) => n * 8, letters: () => ({}), corner: 8, motion: {}, radius: { s: 5, m: 8, l: 14, full: 999 }, buttonCorner: 8, top: { band: false, pattern: null, strength: 0.12, round: false }, bar: { floating: false, mark: 'line' }, depth: 'soft', elevation: () => ({}), largeText: false, reducedMotion: true }),
}));
jest.mock('@runtime', () => ({ announce: () => {}, clock: {}, phone: { haptics: { tap: () => {} } } }));
jest.mock('../../../../template/runtime/app/moving/go', () => ({
  nav: { kind: 'bottom-bar', places: { member: ['home', 'list'] } }, allRoutes: { home: { title: 'Home' }, list: { title: 'List' } }, jumpTo: (name: string) => mockJump(name),
}));
jest.mock('../../../../template/runtime/app/words/look', () => ({ useLook: () => ({ colour: {} }) }));
jest.mock('../../../../template/runtime/app/words/say', () => ({ hasWord: () => false, sayAny: (key: string) => key }));
jest.mock('../../../../template/runtime/shell/seam', () => ({ me: { get: () => null, subscribe: () => () => {} } }));

interface Place { route: string; label: string; testID: string; active: boolean }
const own = (marked: boolean, stub = false) => {
  function Own({ places, onGo }: { places: readonly Place[]; onGo: (route: string) => void }) {
    return <View testID="own.bar">{places.map((p) => <Text key={p.route} testID={p.testID} onPress={() => onGo(p.route)}>{p.label}</Text>)}</View>;
  }
  return Object.assign(Own, marked ? { drawsPlaces: true } : {}, stub ? { isStub: true } : {});
};
const places: Place[] = [{ route: 'home', label: 'Home', testID: 'bar.home', active: true }, { route: 'list', label: 'List', testID: 'bar.list', active: false }];

// a touch frees itself on the next frame: let that run before Jest takes its world away
afterAll(() => new Promise((done) => setTimeout(done, 50)));

it('a PlaceBar that draws no place, as a practice kit writes it, leaves the ready bar with its tabs', async () => {
  await render(<MainBar />);
  expect(screen.queryByTestId('practice.bar')).toBeNull();
  expect(screen.getByTestId('bar.home')).toBeTruthy();
  await fireEvent.press(screen.getByTestId('bar.list'));
  expect(mockJump).toHaveBeenLastCalledWith('list');
});

it.each(['PlaceBar', 'TabBar', 'BottomBar', 'NavigationBar'])('the app\'s own %s that draws the places is the bar', async (name) => {
  const Drawn = barFor({ [name]: own(true) });
  await render(<Drawn places={places} onGo={mockJump} />);
  expect(screen.getByTestId('own.bar')).toBeTruthy();
});

it('a bar that is still the stub code wrote, or does not say that it draws the places, is passed over', () => {
  const ready = barFor({});
  expect(barFor({ TabBar: own(true, true) })).toBe(ready);
  expect(barFor({ BottomBar: own(false) })).toBe(ready);
});
