import { lstat, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, request, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppModel, Processes, RunResult } from '../../../src/contracts/index.ts';
import { buildPaths, FakeClock } from '../../../src/core/index.ts';
import type { PagePhone } from '../../../src/web/index.ts';
import { appIdOf, createPhone, openPreview, openRelay, type PhoneDeps } from '../../../src/phone/index.ts';

const stops: (() => Promise<unknown>)[] = [];
afterEach(async () => { for (const stop of stops.splice(0)) await stop(); });

/** A pretend preview server that remembers what reached it. */
async function preview() {
  const seen: { path: string; headers: IncomingHttpHeaders; body: string }[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c)).on('end', () => {
      seen.push({ path: req.url!, headers: req.headers, body });
      res.writeHead(201, { 'x-from': 'preview' }).end('hello');
    });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  stops.push(() => new Promise((r) => server.close(r)));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen };
}
const get = (port: number, path: string, headers: Record<string, string> = {}, body = '') => new Promise<{ status: number; text: string }>((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', headers: { host: `127.0.0.1:${port}`, ...headers } }, (r) => {
    let text = '';
    r.on('data', (c) => (text += c)).on('end', () => resolve({ status: r.statusCode!, text }));
  });
  req.on('error', reject).end(body);
});

describe('the way from a phone to the preview (design 8.1 rule 7)', () => {
  it('passes the app on, says it was passed on, and keeps the test switches and foreign names out', async () => {
    const app = await preview();
    const relay = await openRelay(app.url, '127.0.0.1');
    stops.push(relay.stop);
    expect(await get(relay.port, '/api/task?x=1', {}, 'words')).toEqual({ status: 201, text: 'hello' });
    expect(app.seen[0]).toMatchObject({ path: '/api/task?x=1', body: 'words', headers: { host: `127.0.0.1:${relay.port}`, 'x-forwarded-for': '127.0.0.1' } });
    for (const path of ['/debug', '/__test/load', '//__test/data?thing=a']) expect((await get(relay.port, path)).status, path).toBe(403);
    expect((await get(relay.port, '/', { host: 'evil.example' })).status).toBe(421);
    expect(app.seen).toHaveLength(1);
    await relay.stop();
    await expect(get(relay.port, '/')).rejects.toThrow();
  });
  it('passes on only the preview of this computer, and says why when a phone cannot be reached', async () => {
    await expect(openRelay('http://example.com:80', '127.0.0.1')).rejects.toThrow('Only the preview');
    const net = (address: string) => ({ en0: [{ address, family: 'IPv4', internal: false }] }) as never;
    expect(await openPreview('http://127.0.0.1:5290', 'demo', net('81.2.69.142'))).toMatchObject({ ok: false, say: expect.stringContaining('not on a Wi-Fi') });
    // an address this computer does not have: the refusal is said, never a link that cannot work
    expect(await openPreview('http://127.0.0.1:5290', 'demo', net('10.255.255.1'))).toMatchObject({ ok: false, say: expect.stringContaining('cannot be given') });
  });
});

const model = { app: { scheme: '1-Tool Shelf' }, screens: {}, journeys: { 'FLW-001': { name: 'Borrow', steps: [] } } } as unknown as AppModel;

async function service(run: (cmd: string[]) => Partial<RunResult> | Error) {
  const root = await mkdtemp(join(tmpdir(), 'phone-test-'));
  stops.push(() => rm(root, { recursive: true, force: true }));
  const paths = buildPaths(root, 'app');
  await mkdir(join(paths.live, '.git'), { recursive: true });
  await mkdir(join(paths.live, 'frontend'), { recursive: true });
  await writeFile(join(paths.live, 'frontend/a.ts'), 'a');
  const ran: { cmd: string; cwd: string }[] = [];
  const processes = { run: async (cmd: string[], o: { cwd: string }) => {
    ran.push({ cmd: cmd.join(' '), cwd: o.cwd });
    const r = run(cmd);
    if (r instanceof Error) throw r;
    return { code: 0, stdout: '', stderr: '', timedOut: false, ms: 1, ...r };
  } } as unknown as Processes;
  return { phone: createPhone({ paths, config: {}, clock: new FakeClock(), state: { log: () => undefined }, processes } as unknown as PhoneDeps), paths, ran };
}
const HAS: Record<string, string> = { xcodebuild: 'Xcode 26.0', xcrun: 'iPhone (0A1B2C3D-0A1B-0A1B-0A1B-0A1B2C3D4E5F)', maestro: '2.0.1' };

describe('build and test on a phone', () => {
  it('without a phone SDK nothing is copied or built, and both answers are did-not-run with the reason', async () => {
    const { phone, paths, ran } = await service(() => new Error('ENOENT'));
    void (phone satisfies PagePhone); // what the page is given is this service (checked by the type check)
    const r = await phone.test(model, 'android');
    expect(r.build).toMatchObject({ verdict: 'did-not-run', say: expect.stringContaining('Android SDK is not installed') });
    expect(r.flows).toMatchObject({ verdict: 'did-not-run', say: expect.stringContaining('Maestro is not installed') });
    await expect(lstat(join(paths.trial, 'phone-build'))).rejects.toThrow();
    expect(ran.some((c) => c.cmd.includes('expo'))).toBe(false);
  });
  it('with the tools it builds a copy of the app, never the published folder, then runs the flows', async () => {
    const { phone, paths, ran } = await service((c) => ({ stdout: HAS[c[0]!] ?? '' }));
    const r = await phone.test(model, 'ios');
    expect(r.build.verdict).toBe('pass');
    const copy = join(paths.trial, 'phone-build');
    expect(ran.filter((c) => c.cmd.includes('expo')).map((c) => c.cwd)).toEqual([copy, copy]);
    expect(await readFile(join(copy, 'frontend/a.ts'), 'utf8')).toBe('a');
    await expect(lstat(join(copy, '.git'))).rejects.toThrow();
    expect((await lstat(join(copy, 'node_modules'))).isSymbolicLink()).toBe(true);
    expect(await readFile(join(paths.trial, 'phone-flows/FLW-001.yaml'), 'utf8')).toContain('appId: "app.mobigen.toolshelf"');
  });
  it('a build that fails runs no flows, and nothing is a pass', async () => {
    const { phone } = await service((c) => (c[0]!.endsWith('expo') ? { code: 1, stderr: 'error: no signing' } : { stdout: HAS[c[0]!] ?? '' }));
    const r = await phone.test(model, 'ios');
    expect(r.build.verdict).toBe('fail');
    expect(r.flows).toMatchObject({ verdict: 'did-not-run', say: expect.stringContaining('did not pass') });
  });
  it('names the app as template/app.config.ts does', () => {
    expect(appIdOf(model)).toBe('app.mobigen.toolshelf');
  });
});
