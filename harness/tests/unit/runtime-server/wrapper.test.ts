import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { load } from './load.ts';
import { tinyServer } from './tiny-app.ts';

const count = async (ask: Awaited<ReturnType<typeof tinyServer>>['ask'], thing = 'Task') => (await ask('GET', `/__test/data?thing=${thing}`)).json.length;

it('step 1: values are checked, the wrong field is named, address text becomes numbers', async () => {
  const { ask } = await tinyServer();
  expect((await ask('POST', '/api/tasks', { title: '', save_key: 'k' }))).toMatchObject({ status: 422, json: { code: 'not_valid', value: { field: 'title' } } });
  expect((await ask('GET', '/api/tasks/count?least=2')).json.value).toEqual({ count: 1, least: 2 });
});
it('step 2: signed out, ended session, wrong role, and never a user from the body', async () => {
  const { ask } = await tinyServer();
  expect((await ask('GET', '/api/tasks/t1', undefined, 'nobody')).status).toBe(401);
  expect((await ask('GET', '/api/tasks/t1', undefined, 'ben')).status).toBe(403);
  await ask('POST', '/__test/session', { user: 'anna', ended: true });
  expect((await ask('GET', '/api/tasks/t1')).json.code).toBe('signed_out');
});
it('step 3: a GET that writes fails and saves nothing', async () => {
  const { ask } = await tinyServer();
  expect((await ask('GET', '/api/sneaky')).json.code).toBe('failed');
  expect(await count(ask)).toBe(1);
});
it('steps 4 and 6: the same key gives the first answer, two at once make one row, other values are refused', async () => {
  const { ask } = await tinyServer();
  const send = () => ask('POST', '/api/tasks', { title: 'New', save_key: 'k' });
  const [a, b] = await Promise.all([send(), send()]);
  expect(a.json.value).toEqual(b.json.value);
  expect(await count(ask)).toBe(2);
  expect((await ask('POST', '/api/tasks', { title: 'Other', save_key: 'k' })).json).toMatchObject({ code: 'not_valid', value: { field: 'save_key' } });
  expect((await ask('GET', '/__test/messages')).json).toMatchObject([{ channel: 'mail', state: 'sent' }]);
});
it('step 5: an answer that does not fit saves nothing; a kept failure saves', async () => {
  const { ask, store } = await tinyServer();
  expect((await ask('POST', '/api/bad', {})).status).toBe(500);
  expect(await count(ask)).toBe(1);
  expect((await ask('POST', '/api/code', { digits: '123456' })).status).toBe(401);
  expect(await count(ask)).toBe(2);
  expect((await store.dump())._activity).toMatchObject([{ call: 'tryCode', thingId: 'counted' }]);
  expect((await ask('GET', '/__test/calls?call=tryCode')).json[0].values.digits).toBe('[hidden]');
});
it('named failures, unbuilt calls, and the envelope with time and data set', async () => {
  const { ask } = await tinyServer();
  expect(await ask('POST', '/api/tasks', { title: 'full', save_key: 'f' })).toMatchObject({ status: 409, json: { ok: false, code: 'tasks_full', value: { most: 3 } } });
  expect((await ask('POST', '/api/not-built', {})).json).toMatchObject({ code: 'failed', value: { say: 'not built' } });
  const { json } = await ask('GET', '/api/tasks/t1', undefined, 'anna', { 'x-mde-req': 'req_1' });
  expect(json).toMatchObject({ ok: true, code: '', requestId: 'req_1', value: { task: { id: 't1' } } });
  expect(json.now).toMatch(/Z$/); expect(json.data).toMatch(/^data_/);
});
it('a lost answer is saved but not told; the repeat gets it; a crash saves nothing', async () => {
  const { ask } = await tinyServer();
  await ask('POST', '/__test/fail', { call: 'addTask', code: '', times: 1 });
  const lost = await ask('POST', '/api/tasks', { title: 'New', save_key: 'k' });
  expect(lost).toMatchObject({ status: 502, json: null });
  expect((await ask('POST', '/api/tasks', { title: 'New', save_key: 'k' })).json.ok).toBe(true);
  expect(await count(ask)).toBe(2);
  await ask('POST', '/__test/fail', { call: 'addTask', code: '!', times: 1 });
  expect((await ask('POST', '/api/tasks', { title: 'More', save_key: 'l' })).status).toBe(500);
  expect(await count(ask)).toBe(2);
});
it('a crash answers with the name the book gives a broken server, else `failed`', async () => {
  const { crashCode } = await load('errors');
  const spec = (errors: Record<string, number>) => ({ errors });
  expect(crashCode(spec({ sold_out: 409, server: 500 }))).toBe('server');
  expect(crashCode(spec({ sold_out: 409 }))).toBe('failed');
});
it('a starting state: rows, story dates, clock; an impossible one is refused and changes nothing', async () => {
  const { ask } = await tinyServer();
  const state = { base: 'typical', now: '2027-01-01T08:00:00Z', user: 'cara', rows: { Person: [{ id: 'cara', name: 'Cara' }] } };
  expect((await ask('POST', '/__test/load', state)).json.ok).toBe(true);
  expect((await ask('GET', '/__test/data?thing=Task&id=t1')).json).toMatchObject({ due_on: '2027-01-04', at: '2026-12-31T18:40:00Z' });
  expect((await ask('POST', '/__test/load', { base: 'empty', rows: { Task: [{ title: 'x', owner: 'nobody' }] } })).status).toBe(422);
  expect(await count(ask, 'Person')).toBe(3);
  // what came since then, told apart from an equal row that was there before
  expect((await ask('POST', '/api/tasks', { title: 'Mine', save_key: 'n' })).json).toMatchObject({ ok: true });
  expect((await ask('GET', '/__test/data?thing=Task&added=1')).json).toMatchObject([{ title: 'Mine' }]);
  expect(await count(ask)).toBe(2);
});
it('a job runs at its own time when the clock moves', async () => {
  const { ask } = await tinyServer();
  await ask('POST', '/__test/load', { base: 'typical', now: '2027-01-01T08:00:00Z' });
  await ask('POST', '/api/remind', {});
  await ask('POST', '/__test/clock', { hold: true });
  expect((await ask('POST', '/__test/clock', { advance: 3600_000 })).json.now).toMatch(/^2027-01-01T09:00/);
  expect(await count(ask)).toBe(1);
  await ask('POST', '/__test/clock', { advance: 3 * 86_400_000 });
  expect((await ask('GET', '/__test/data?thing=Task&id=rung')).json.at).toMatch(/^2027-01-02T09:00:0/);
});
it('new demo data: untouched demo rows change, user rows stay, a deleted demo row does not come back', async () => {
  const { ask, store } = await tinyServer();
  await ask('POST', '/api/tasks', { title: 'Mine', save_key: 'm' });
  const content = await store.dump();
  await store.reset({ ...content, Task: content.Task.filter((t: { id: string }) => t.id !== 't1'), Person: content.Person.map((p: object) => ({ ...p, name: 'old name' })), _marks: content._marks.map((m: { id: string }) => (m.id === 'Task/t1' ? { ...m, mark: 'gone' } : m)) });
  expect((await ask('POST', '/__demo/merge', {})).json).toEqual({ ok: true, left: ['Task/t1'] });
  expect((await ask('GET', '/__test/data?thing=Task')).json.map((t: { title: string }) => t.title)).toEqual(['Mine']);
  expect((await ask('GET', '/__test/data?thing=Person&id=anna')).json.name).toBe('Anna');
});
it('the web export falls back to index.html, /debug works, and production has none of the switches', async () => {
  const web = mkdtempSync(join(tmpdir(), 'mde-web-'));
  writeFileSync(join(web, 'index.html'), '<p>app</p>');
  const { ask } = await tinyServer('preview', { web });
  expect((await ask('GET', '/tasks/t1')).text).toBe('<p>app</p>');
  expect((await ask('GET', '/missing.js')).status).toBe(404);
  expect((await ask('GET', '/debug')).text).toContain('Copy a fault bundle');
  expect((await ask('GET', '/debug', undefined, 'anna', { 'x-forwarded-for': '1.2.3.4' })).status).toBe(403);
  const live = await tinyServer('production', { web });
  for (const path of ['/__test/data?thing=Task', '/__demo/users', '/debug']) expect((await live.ask('GET', path)).status).toBe(404);
  expect((await live.ask('POST', '/__test/load', { base: 'empty' })).status).toBe(404);
});
it('log lines carry the IDs of the press; planted keys, codes and link keys never reach the file', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'mde-log-')), 'app.jsonl'), { createLog } = await load('log');
  const { ask } = await tinyServer('test', { log: createLog({ file, build: 'bld_1', version: 'v9' }) });
  await ask('POST', '/api/tasks', { title: 'New', save_key: 'k' }, 'anna', { 'x-mde-req': 'req_7', 'x-mde-tap': 'tap_3', 'x-mde-screen': 'SCR-006', 'x-mde-element': 'SCR-006.done' });
  const fake = `sk-${'a1B2'.repeat(8)}`;
  await ask('POST', '/_log', { lines: [{ level: 'error', text: `boom ${fake}`, values: { digits: '123456', link_key: 'abcdef', postal_code: '10115' } }] });
  const text = readFileSync(file, 'utf8'), [call, line] = text.trim().split('\n').map((l) => JSON.parse(l));
  expect(call).toMatchObject({ level: 'info', build: 'bld_1', version: 'v9', source: 'server', req: 'req_7', tap: 'tap_3', screen: 'SCR-006', element: 'SCR-006.done', user: 'anna', call: 'addTask', status: 200, outcome: 'ok' });
  expect(line).toMatchObject({ level: 'error', source: 'app', values: { postal_code: '10115' } });
  for (const secret of [fake, '123456', 'abcdef']) expect(text).not.toContain(secret);
});
it('a picture is stored under an ID of ours and served again; what is no picture is refused', async () => {
  const { default: sharp } = await import('sharp');
  const { server } = await tinyServer();
  const png = await sharp({ create: { width: 4, height: 4, channels: 3, background: 'red' } }).png().toBuffer();
  const row = await server.files.take(new Uint8Array(png), 'image/png');
  expect(row).toMatchObject({ type: 'image/png' });
  expect((await server.files.read(row.id, row)).bytes.length).toBe(row.size);
  expect(await server.files.take(new TextEncoder().encode('no picture'), 'image/png')).toBe(null);
  expect(await server.files.take(new TextEncoder().encode('<script>'), 'text/html')).toBe(null);
});
it('a call parked by a test on the held clock is no work: the server is idle, and moving the clock brings the answer', async () => {
  const { ask } = await tinyServer();
  await ask('POST', '/__test/clock', { hold: true });
  await ask('POST', '/__test/delay', { call: 'getTask', ms: 8000 });
  const idle = async () => (await ask('GET', '/__test/idle')).json;
  let answer: unknown = null;
  const sent = ask('GET', '/api/tasks/t1').then((a) => { answer = a.json.value; });
  await new Promise((next) => setTimeout(next, 100));
  expect([await idle(), answer]).toEqual([{ idle: true, waitingFor: [] }, null]);
  await ask('POST', '/__test/clock', { advance: 7000 });
  await new Promise((next) => setTimeout(next, 100));
  expect(answer).toBeNull();
  await ask('POST', '/__test/clock', { advance: 1000 });
  await sent;
  expect(answer).toMatchObject({ task: { id: 't1' } });
  expect(await idle()).toEqual({ idle: true, waitingFor: [] });
});
it('a test server that cannot save says why, for the clock as for a starting state', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'mde-gone-')), { ask } = await tinyServer('test', {}, folder);
  rmSync(folder, { recursive: true });
  for (const [path, body] of [['/__test/clock', { advance: 1000 }], ['/__test/load', { base: 'typical' }]] as const) {
    expect(await ask('POST', path, body), path).toMatchObject({ status: 422, json: { code: 'bad_request', say: expect.stringMatching(/ENOENT.*store\.tmp/) } });
  }
});
