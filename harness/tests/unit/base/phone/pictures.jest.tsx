/** A stored picture on a phone: the app's server goes in front of `/files/<id>` and of a bare picture ID. */
import { render, screen } from '@testing-library/react-native';
import { Icon } from '../../../../template/frontend/base/media/Icon';
import { Picture } from '../../../../template/frontend/base/media/Picture';

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: (p: any) => <View testID="image" source={p.source} /> };
});
jest.mock('@theme', () => ({ useTheme: () => ({ tone: new Proxy({}, { get: () => '#000000' }), corner: 12, radius: { s: 7, m: 12, l: 20, full: 999 }, buttonCorner: 12, depth: 'soft', elevation: () => ({}), reducedMotion: true }) }));
let mockBase = '';
jest.mock('@runtime', () => ({ serverAddress: (path: string) => `${mockBase}${path}` }));

const shown = async (source: any) => {
  const view = await render(<Picture source={source} alt="a dish" ratio={1} />);
  const found = screen.getByTestId('image', { includeHiddenElements: true }).props.source;
  await view.unmount();
  return found;
};
const HOST = 'http://192.168.1.2:4000';

beforeEach(() => { mockBase = HOST; });

it('a /files address and a bare ID of the data are asked of the app server', async () => {
  expect(await shown('/files/3f9a0c21d4e5b6a7.jpg')).toBe(`${HOST}/files/3f9a0c21d4e5b6a7.jpg`);
  expect(await shown('3f9a0c21d4e5b6a7.jpg')).toBe(`${HOST}/files/3f9a0c21d4e5b6a7.jpg`);
  expect(await shown('file_01jgh0000000000000000000abcdefghjkmn')).toBe(`${HOST}/files/file_01jgh0000000000000000000abcdefghjkmn`);
  expect(await shown({ uri: '/files/a.png', width: 4 })).toEqual({ uri: `${HOST}/files/a.png`, width: 4 });
});

it('every other source is left as it is', async () => {
  for (const source of ['https://example.com/a.jpg', 'file:///cache/picked.jpg', 'blob:http://x/1', 'data:image/png;base64,AA==', 7, { uri: 'https://example.com/a.jpg' }]) {
    expect(await shown(source)).toEqual(source);
  }
});

it('in the web preview the server is the page itself, so the address stays relative', async () => {
  mockBase = '';
  expect(await shown('/files/a.jpg')).toBe('/files/a.jpg');
  expect(await shown('3f9a0c21d4e5b6a7.jpg')).toBe('/files/3f9a0c21d4e5b6a7.jpg');
});

it('an icon file of the app that the server keeps is found the same way', async () => {
  await render(<Icon source="/files/a.png" />);
  expect(screen.getByTestId('image', { includeHiddenElements: true }).props.source).toBe(`${HOST}/files/a.png`);
});
