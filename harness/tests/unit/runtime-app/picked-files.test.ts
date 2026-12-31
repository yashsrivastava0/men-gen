/** A picked photo through the app's own client into the app's own server: it must end up as a stored file. */
import { expect, it } from 'vitest';
import { z } from 'zod';
import { localData } from '../../../template/runtime/app/client/local-file.web';
import { createRuntime } from '../../../template/runtime/app/runtime-core';
import { memoryKept } from '../../../template/runtime/app/state/kept';
import { generated, tinyServer } from '../runtime-server/tiny-app.ts';
import { call } from './fake';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
const addPhoto = call('addPhoto', { id: 'addPhoto', method: 'POST', path: '/photos', writes: true });
const app = {
  ...generated,
  calls: { ...generated.calls, addPhoto: { ...addPhoto, roles: ['Owner'] } },
  inputs: { ...generated.inputs, addPhoto: z.strictObject({ picture: z.string(), more: z.array(z.string()).optional(), note: z.string() }) },
  outputs: { ...generated.outputs, addPhoto: z.object({ picture: z.string(), more: z.array(z.string()), note: z.string() }) },
  handlers: {
    ...generated.handlers,
    addPhoto: async () => ({ default: { callName: 'addPhoto', isStub: false, run: async ({ input }: { input: { picture: string; more?: string[]; note: string } }) => ({ picture: input.picture, more: input.more ?? [], note: input.note }) }, jobs: {} }),
  },
};

async function phoneAndServer() {
  const { server } = await tinyServer('test', { generated: app });
  const rt = createRuntime({
    app: 'tiny', version: 'v1', calls: { addPhoto }, sharedSpecs: {}, schemas: { outputs: {} }, phone: memoryKept(), secure: memoryKept(), slot: '1', base: () => '', screen: () => 'SCR-001',
    timers: { realNow: () => Date.now(), setTimer: () => 0, clearTimer: () => {} },
    fetch: async (url, init) => server.hono.request(`http://localhost${url}`, init),
    readLocal: localData,
  });
  rt.session.signInAs('anna');
  return { rt, server };
}
const picked = () => URL.createObjectURL(new Blob([PNG], { type: 'image/png' }));

it('the server keeps the picked photo as a file, and the call gets its ID', async () => {
  const { rt, server } = await phoneAndServer();
  const answer = await rt.caller.send('addPhoto', { picture: picked(), note: 'blob: or file: in a sentence stays text' });
  expect(answer).toMatchObject({ ok: true, value: { picture: expect.stringMatching(/^file_[0-9a-z]+$/), note: 'blob: or file: in a sentence stays text' } });
  const { picture } = (answer as { value: { picture: string } }).value;
  const stored = await server.hono.request(`http://localhost/files/${picture}`);
  expect([stored.status, stored.headers.get('content-type')]).toEqual([200, 'image/png']);
  expect(Buffer.from(await stored.arrayBuffer()).subarray(1, 4).toString()).toBe('PNG');
});

it('several pictures are each kept; an ID that was stored before is sent as it is', async () => {
  const { rt } = await phoneAndServer();
  const answer = await rt.caller.send('addPhoto', { picture: 'file_01abc', more: [picked(), '3f9a0c21d4e5b6a7.jpg'], note: '' });
  expect(answer).toMatchObject({ ok: true, value: { picture: 'file_01abc', more: [expect.stringMatching(/^file_/), '3f9a0c21d4e5b6a7.jpg'] } });
});

it('a file that cannot be read any more fails the call, and nothing is sent in its place', async () => {
  const { rt } = await phoneAndServer();
  const gone = picked();
  URL.revokeObjectURL(gone);
  expect(await rt.caller.send('addPhoto', { picture: gone, note: '' })).toMatchObject({ ok: false, code: 'failed' });
});
