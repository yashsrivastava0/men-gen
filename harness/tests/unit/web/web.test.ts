import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { HarnessConfig, VerificationRecord } from '../../../src/contracts/index.ts';
import { coverage, createWeb } from '../../../src/web/index.ts';
import type { WebServer } from '../../../src/web/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

const config = { live: false, settings: { tests: { min_pass_share: null } } } as unknown as HarnessConfig;
let dir = '';
let demo: Awaited<ReturnType<typeof demoBuild>>;
let web: WebServer;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'web-'));
  demo = await demoBuild(dir, { config, titles: [['<img src=x onerror=alert(1)>', 'A']] });
  web = await createWeb({ ...demo, port: 0 });
});
afterEach(async () => { await web.stop(); await rm(dir, { recursive: true, force: true }); });

const token = async () => /content="([\w-]{20,})"/.exec(await (await fetch(web.url)).text())![1]!;
const act = (headers: Record<string, string>, body: unknown = { action: { do: 'pause' } }) => fetch(`${web.url}/api/act`, { method: 'POST', headers, body: JSON.stringify(body) });
const raw = (path: string, host: string) => new Promise<number>((resolve, reject) => {
  request({ host: '127.0.0.1', port: web.port, path, headers: { host } }, (r) => { r.resume(); resolve(r.statusCode!); }).on('error', reject).end();
});
async function readEvents(from: number, count: number): Promise<{ name: string; data: any }[]> {
  const stop = new AbortController();
  const answer = await fetch(`${web.url}/api/events?from=${from}`, { signal: stop.signal });
  const reader = answer.body!.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  while (text.split('\n\n').length <= count) text += (await reader.read()).value ?? '';
  stop.abort();
  return text.split('\n\n').filter(Boolean).map((b) => ({ name: /event: (.*)/.exec(b)![1]!, data: JSON.parse(/data: (.*)/.exec(b)![1]!) }));
}

describe('keeping other websites out (design 8.1)', () => {
  it('refuses a foreign Host, a foreign or missing Origin, and a missing token; accepts our own page once per action ID', async () => {
    expect(await raw('/api/snapshot', 'evil.example')).toBe(421);
    const t = await token();
    expect((await act({ 'x-harness-token': t, origin: 'http://evil.example' })).status).toBe(403);
    expect((await act({ 'x-harness-token': t })).status).toBe(403);
    expect((await act({ origin: web.url })).status).toBe(403);
    expect(demo.acts).toEqual([]);
    const ours = { origin: web.url, 'x-harness-token': t };
    await act(ours, { actionId: 'a1', action: { do: 'pause' } });
    expect((await act(ours, { actionId: 'a1', action: { do: 'pause' } })).status).toBe(200);
    expect(demo.acts).toEqual([{ do: 'pause' }]);
    expect((await act(ours, { action: { do: 'erase' } })).status).toBe(400);
  });
});

describe('live events', () => {
  it('after a reconnect continue at the next number, with no loss and no repeat', async () => {
    for (let i = 0; i < 5; i += 1) demo.emit('log', { i });
    const got = await readEvents(3, 3);
    expect(got.map((e) => e.name)).toEqual(['hello', 'change', 'change']);
    expect(got.slice(1).map((e) => e.data.seq)).toEqual([4, 5]);
  });
  it('a page too far behind, or from another life, gets a fresh snapshot', async () => {
    for (let i = 0; i < 600; i += 1) demo.emit('log', { i });
    expect((await readEvents(1, 2))[1]).toMatchObject({ name: 'snapshot', data: { seq: 600 } });
    expect((await readEvents(9000, 2))[1]!.name).toBe('snapshot');
  });
});

describe('data stays data', () => {
  it('serves a real picture and no path that leads out', async () => {
    await mkdir(join(demo.paths.shots, 'SCR-001'), { recursive: true });
    await writeFile(join(demo.paths.shots, 'SCR-001', 'a.png'), 'x');
    await writeFile(join(dir, 'secret.png'), 'secret');
    await symlink(join(dir, 'secret.png'), join(demo.paths.shots, 'SCR-001', 'link.png'));
    expect(await raw('/api/shot/SCR-001/a.png', `127.0.0.1:${web.port}`)).toBe(200);
    for (const path of ['/api/shot/SCR-001/link.png', '/api/shot/..%2f..%2f/secret.png', '/api/shot/SCR-001/..%2f..%2f..%2fsecret.png', '/ui/..%2findex.ts']) {
      expect(await raw(path, `127.0.0.1:${web.port}`)).toBe(404);
    }
  });
  it('a hostile screen name travels as JSON text and the page never writes HTML', async () => {
    const answer = await fetch(`${web.url}/api/snapshot`);
    expect(answer.headers.get('content-type')).toContain('application/json');
    expect(answer.headers.get('content-security-policy')).toContain("script-src 'self'");
    for (const file of ['dom', 'main', 'tiles', 'chat', 'preview', 'questions', 'versions', 'spend', 'report', 'logs']) {
      expect(await (await fetch(`${web.url}/ui/${file}.js`)).text()).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
    }
  });
});

it('a check that did not run, or ran on older code, is never counted as passed', () => {
  const v = (item: string, at: string, fingerprint: string, verdict: VerificationRecord['verdict']) => ({ item, check: 'x', screen: 'S', verdict, unsteady: false, fingerprint, commit: 'c', at });
  expect(coverage([v('a', '1', 'old', 'pass'), v('b', '2', 'new', 'pass'), v('c', '2', 'new', 'did-not-run')]).map((r) => r.state)).toEqual(['stale', 'passed', 'blocked']);
});
