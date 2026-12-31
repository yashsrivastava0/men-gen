/** A picked photo on a phone, through the app's real runtime: the bytes of the `file://` address travel with the call. */
import { runtime } from '../../../../template/runtime/app/the-runtime';

const mockRead: string[] = [];
jest.mock('expo-file-system', () => ({
  File: jest.fn((mockUri: string) => ({ type: '', base64: async () => { mockRead.push(mockUri); return 'QUJD'; } })),
}));
jest.mock('expo-sqlite/kv-store', () => ({ getItemSync: () => null, setItemSync: () => {}, removeItemSync: () => {}, getAllKeysSync: () => [] }));
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItem: () => {} }));

it('a picked photo and a picked paper are sent as their bytes; other text stays', async () => {
  const sent: string[] = [];
  global.fetch = jest.fn(async (url: string, init: { body: string }) => {
    if (!url.endsWith('/_log')) sent.push(init.body);
    return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, code: '', value: {}, requestId: 'r', now: '', data: '' }) };
  }) as never;
  const answer = await runtime.caller.send('addPhoto', { picture: 'file:///cache/ImagePicker/a.JPG', paper: 'content://docs/7', note: 'file: in a sentence' });
  expect(answer).toEqual({ ok: true, value: {} });
  expect(mockRead).toEqual(['file:///cache/ImagePicker/a.JPG', 'content://docs/7']);
  expect(JSON.parse(sent[0]!)).toEqual({ picture: 'data:image/jpeg;base64,QUJD', paper: 'data:application/octet-stream;base64,QUJD', note: 'file: in a sentence' });
});
