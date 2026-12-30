/** A phone has no "same origin": the link of the QR code says where the app's server is (design 3.10, rule 1). */
import * as Linking from 'expo-linking';
import { serverBase } from '../../../../template/runtime/app/state/device';
import { takeLink, takeStartLink } from '../../../../template/runtime/shell/server-link';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  getItemSync: (k: string) => mockStore.get(k) ?? null, setItemSync: (k: string, v: string) => void mockStore.set(k, v),
  removeItemSync: (k: string) => void mockStore.delete(k), getAllKeysSync: () => [...mockStore.keys()],
}));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => {} }));
jest.mock('expo-linking', () => ({ getInitialURL: jest.fn(async () => null) }));

const link = (server: string) => `shelf://?server=${encodeURIComponent(server)}`;
beforeEach(() => { mockStore.clear(); process.env.EXPO_PUBLIC_MDE_MODE = 'preview'; process.env.EXPO_PUBLIC_MDE_SERVER = 'http://192.168.1.2:4000/'; });

it('the address built in is used until a scanned link brings a new one, which is kept', async () => {
  expect(serverBase()).toBe('http://192.168.1.2:4000');
  (Linking.getInitialURL as jest.Mock).mockResolvedValueOnce(link('http://10.0.0.7:5290'));
  await takeStartLink();
  expect(serverBase()).toBe('http://10.0.0.7:5290');
  await takeStartLink(); // started again by hand, with no link
  expect(serverBase()).toBe('http://10.0.0.7:5290');
  expect(takeLink(link('http://172.20.1.9:4101/'))).toBe(true);
  expect(serverBase()).toBe('http://172.20.1.9:4101');
});

it('only a plain address of the home network is taken, and only by a preview or test build', () => {
  for (const bad of ['http://81.2.69.142:80', 'https://evil.example', 'http://192.168.1.5.evil.example', 'http://192.168.1.5:4000@evil.example', 'http://172.32.0.1', 'javascript:alert(1)', '%E0%A4%A']) {
    expect([bad, takeLink(link(bad))]).toEqual([bad, false]);
  }
  expect(takeLink('shelf://tasks/1')).toBe(false);
  process.env.EXPO_PUBLIC_MDE_MODE = 'production';
  expect(takeLink(link('http://10.0.0.7:5290'))).toBe(false);
  expect(serverBase()).toBe('http://192.168.1.2:4000');
});

it('a preview build may talk plain http on the home network; a finished app may not', () => {
  const read = (mode: string) => {
    let config: any;
    jest.isolateModules(() => { process.env.EXPO_PUBLIC_MDE_MODE = mode; config = require('../../../../template/app.config').default; });
    return config;
  };
  expect(read('preview').ios.infoPlist).toMatchObject({ NSAppTransportSecurity: { NSAllowsLocalNetworking: true }, NSLocalNetworkUsageDescription: expect.any(String) });
  expect(read('preview').mods.android.manifest).toEqual(expect.any(Function));
  expect(read('production').ios.infoPlist).toBeUndefined();
  expect(read('production').mods).toBeUndefined();
});
