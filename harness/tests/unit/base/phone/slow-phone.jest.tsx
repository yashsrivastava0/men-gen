/** A phone with little memory is taken as slow: it starts with the plain form of every effect. A browser (no memory size) does not. */
const mockDevice: { totalMemory: number | null } = { totalMemory: null };
jest.mock('expo-device', () => mockDevice);
jest.mock('uniwind', () => ({ Uniwind: { setTheme: () => {} } }));

const effectsWith = (memory: number | null): string => {
  let level = '';
  mockDevice.totalMemory = memory;
  jest.isolateModules(() => { level = require('../../../../template/frontend/theme/settings').getLookSettings().effects; });
  return level;
};

it('3 GB or less starts with light effects; more, or unknown, with full ones', () => {
  expect([effectsWith(1.9e9), effectsWith(2.9e9), effectsWith(3.8e9), effectsWith(8e9), effectsWith(null)]).toEqual(['light', 'light', 'full', 'full', 'full']);
});
