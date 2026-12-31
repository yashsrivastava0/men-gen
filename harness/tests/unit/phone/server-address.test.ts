/** The phone app is told where the app's server is: built in by the phone build, and by the link of the QR code. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { demoBuild } from '../../../scripts/demo-build.ts';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import type { AppModel, Processes } from '../../../src/contracts/index.ts';
import { buildPaths, FakeClock } from '../../../src/core/index.ts';
import { createPhone, phoneLink, type PhoneDeps } from '../../../src/phone/index.ts';
import { createWeb } from '../../../src/web/index.ts';

const stops: (() => Promise<unknown>)[] = [];
afterEach(async () => { for (const stop of stops.splice(0).reverse()) await stop(); });
const model = { app: { scheme: 'shelf' }, screens: {}, journeys: {} } as unknown as AppModel;
const nets = (address: string) => ({ en0: [{ address, family: 'IPv4', internal: false }] }) as never;
const HAS: Record<string, string> = { xcodebuild: 'Xcode 26.0', xcrun: 'iPhone (0A1B2C3D-0A1B-0A1B-0A1B-0A1B2C3D4E5F)', adb: 'Android Debug Bridge', java: 'openjdk version "21"', maestro: '2.0.1' };

async function service(more: Partial<PhoneDeps> = {}) {
  const root = await mkdtemp(join(tmpdir(), 'phone-server-'));
  stops.push(() => rm(root, { recursive: true, force: true }));
  const paths = buildPaths(root, 'app');
  await mkdir(join(paths.live, 'frontend'), { recursive: true });
  await writeFile(join(paths.live, 'frontend/a.ts'), 'a');
  const expo: { cmd: string; env: Record<string, string> }[] = [];
  const processes = { run: async (cmd: string[], o: { env?: Record<string, string> }) => {
    if (cmd[0]!.endsWith('expo')) expo.push({ cmd: cmd.join(' '), env: o.env ?? {} });
    return { code: 0, stdout: HAS[cmd[0]!] ?? '', stderr: '', timedOut: false, ms: 1 };
  } } as unknown as Processes;
  return { phone: createPhone({ paths, config: {}, clock: new FakeClock(), state: { log: () => undefined }, processes, ...more } as unknown as PhoneDeps), expo };
}

describe('the server address of a phone', () => {
  it('the app link opens the app at its start and carries the address', () => {
    expect(phoneLink(5290, 'shelf', nets('192.168.1.5'))).toMatchObject({ ok: true, qr: 'shelf://?server=http%3A%2F%2F192.168.1.5%3A5290' });
  });

  it('the phone build carries it, as a release build, or the address would not be inside', async () => {
    const { phone, expo } = await service();
    await phone.test(model, 'ios', 'http://192.168.1.5:5290');
    expect(expo.map((c) => c.cmd)).toEqual([expect.stringContaining('prebuild'), expect.stringContaining('run:ios --no-bundler --configuration Release')]);
    for (const c of expo) expect(c.env).toMatchObject({ EXPO_PUBLIC_MDE_MODE: 'preview', EXPO_PUBLIC_MDE_SERVER: 'http://192.168.1.5:5290' });
  });

  it('a preview of this computer only is opened to the network for the build and its tests, then closed', async () => {
    const server = createServer((_q, r) => r.end('ok'));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    stops.push(() => new Promise((r) => server.close(r)));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // no home network: a simulator on this computer still reaches it, the Android one by its own name for this computer
    const { phone, expo } = await service({ nets: nets('81.2.69.142') });
    await phone.test(model, 'android', url);
    expect(expo.at(-1)!.env['EXPO_PUBLIC_MDE_SERVER']).toBe(url.replace('127.0.0.1', '10.0.2.2'));
    expect(expo.at(-1)!.cmd).toContain('run:android --no-bundler --variant release');
    await phone.test(model, 'ios', url);
    expect(expo.at(-1)!.env['EXPO_PUBLIC_MDE_SERVER']).toBe(url);
  });

  it('`phone <app> --platform` starts the preview first and builds with its address', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'phone-cli-server-'));
    stops.push(() => rm(dir, { recursive: true, force: true }));
    const demo = await demoBuild(join(dir, 'builds'));
    demo.snapshot.build.app_version = 'v1';
    await mkdir(demo.paths.root, { recursive: true });
    const did: string[] = [];
    const parts = {
      models: { load: async () => model },
      gate: { startPreview: async () => (did.push('start'), { url: 'http://127.0.0.1:5290' }), stopPreview: async () => void did.push('stop') },
      phone: {
        tools: async () => [],
        test: async (_m: unknown, _p: unknown, server?: string) => (did.push(`build with ${server}`), { build: { verdict: 'pass', say: 'built' }, flows: { verdict: 'pass', say: 'passed' }, shots: { verdict: 'pass', say: 'taken' } }),
        open: async () => ({ ok: true, url: 'http://192.168.1.5:5290', app: 'shelf://?server=x', say: 'Open it.', stop: async () => void did.push('closed') }),
      },
    };
    const state = { ...demo.state, build: () => demo.snapshot.build, lock: async () => ({ release: async () => {} }) };
    const ctx: CliContext = {
      out: () => {}, err: () => {}, env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => demo.config, ask: async () => null, openUrl: async () => {}, exitNow: () => {},
      onInterrupt: (fn) => { setImmediate(fn); return () => {}; },
      compose: async () => ({ ...demo, state, parts, close: async () => {} }) as unknown as Harness,
    };
    expect(await run(['phone', 'demo', '--platform', 'ios'], ctx)).toBe(0);
    expect(did).toEqual(['start', 'build with http://192.168.1.5:5290', 'closed', 'stop']);
  });

  it('the page\'s "build and test" hands over the address of its preview', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'phone-web-server-'));
    stops.push(() => rm(dir, { recursive: true, force: true }));
    const demo = await demoBuild(dir, { config: { live: false, settings: { tests: { min_pass_share: null } } } as never });
    demo.snapshot.preview.url = 'http://127.0.0.1:5290';
    const got: unknown[] = [];
    const web = await createWeb({
      ...demo, port: 0, models: { load: async () => model },
      phone: { tools: async () => [], open: async () => ({ ok: false, say: 'no' }), test: async (_m, _p, server) => (got.push(server), { build: { verdict: 'pass', say: '' }, flows: { verdict: 'pass', say: '' }, shots: { verdict: 'pass', say: '' } }) },
    });
    stops.push(() => web.stop());
    const token = /content="([\w-]{20,})"/.exec(await (await fetch(web.url)).text())![1]!;
    await fetch(`${web.url}/api/act`, { method: 'POST', headers: { origin: web.url, 'x-harness-token': token }, body: JSON.stringify({ action: { do: 'phone-test', platform: 'ios' } }) });
    await expect.poll(() => got).toEqual(['http://127.0.0.1:5290']);
  });
});
