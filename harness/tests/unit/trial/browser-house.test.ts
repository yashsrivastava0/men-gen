import { mkdtemp, rm, stat } from 'node:fs/promises';
import { createServer as createHttp } from 'node:http';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';
import { expect, test } from 'vitest';
import { HARNESS_ROOT, findBrowser } from '../../../src/core/index.ts';
import { BrowserHouse } from '../../../src/trial/browser.ts';
import { createProcesses, sandboxWorks } from '../../../src/workspace/index.ts';
import { newBuild, put } from '../workspace/setup.ts';

test('a browser that is there is found without a setting: the own build, else the newest, else one of the system', async () => {
  const at = await mkdtemp(join(tmpdir(), 'browsers-'));
  const program = (path: string): string => {
    mkdirSync(dirname(join(at, path)), { recursive: true });
    writeFileSync(join(at, path), '');
    chmodSync(join(at, path), 0o755);
    return join(at, path);
  };
  const wanted = join(at, 'b/chromium-1260/chrome-linux64/chrome');
  const env = { HOME: at, PLAYWRIGHT_BROWSERS_PATH: join(at, 'b') }; // a home of its own: this computer's may hold Playwright's browser
  try {
    mkdirSync(join(at, 'b/chromium_headless_shell-1260/chrome-headless-shell-linux64'), { recursive: true }); // an unfinished download
    const system = program('usr/chromium');
    expect(findBrowser(wanted, { HOME: at, PLAYWRIGHT_BROWSERS_PATH: join(at, 'none') }, [system])).toBe(system);
    program('b/chromium-1100/chrome-linux/chrome');
    const newer = program('b/chromium-1243/chrome-linux64/chrome');
    expect(findBrowser(wanted, env, [system])).toBe(newer);
    const small = program('b/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell');
    expect(findBrowser(wanted, env, [system])).toBe(small);
    program('b/chromium-1300/chrome-linux64/chrome');
    expect(findBrowser(wanted, env, [system])).not.toBe(small);
    program('b/chromium-1260/chrome-linux64/chrome');
    expect(findBrowser(wanted, env, [system])).toBe(wanted);
    expect(findBrowser(wanted, { ...env, MDE_CHROMIUM: system })).toBe(system);
    expect(findBrowser(wanted, { ...env, MDE_CHROMIUM: join(at, 'wrong') })).toBeNull();
  } finally {
    await rm(at, { recursive: true, force: true });
  }
});

/** A house with the real processes, and a folder that stands for what the box must close. */
async function open() {
  const b = await newBuild();
  const processes = createProcesses(b.paths, { openWhereNoBox: true });
  const house = new BrowserHouse(processes);
  return { b, house, close: async () => { await house.close(); await processes.killAll(); await b.remove(); } };
}
const listening = async (answer: string): Promise<{ url: string; port: number; asked(): number; close(): void }> => {
  let asked = 0;
  const server = createHttp((_, res) => { asked += 1; res.setHeader('content-type', 'text/html'); res.setHeader('access-control-allow-origin', '*'); res.end(answer); });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, port, asked: () => asked, close: () => void server.close() };
};

test('a page reaches nothing outside, also not through the proxy of this machine', { timeout: 60_000 }, async () => {
  let asked = 0;
  const proxy = createServer((socket) => { asked += 1; socket.destroy(); });
  await new Promise<void>((done) => proxy.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
  const names = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'];
  const before = names.map((n) => process.env[n]);
  names.forEach((n) => { process.env[n] = url; });
  const { house, close } = await open();
  try {
    const answers = await house.use(null, {}, async (context) => {
      const page = await context.newPage();
      return page.evaluate(async () => {
        const go = (to: string): Promise<string> => fetch(to, { mode: 'no-cors' }).then(() => 'open', () => 'refused');
        return [await go('https://example.com/'), await go('http://example.com/')];
      });
    });
    expect([...answers, asked]).toEqual(['refused', 'refused', 0]);
  } finally {
    await close();
    proxy.close();
    names.forEach((n, i) => { if (before[i] === undefined) delete process.env[n]; else process.env[n] = before[i]; });
  }
});

test.skipIf(process.platform !== 'linux' || !sandboxWorks().ok)('who holds the browser of a test run opens the app, and no file, no other port and no way out', { timeout: 90_000 }, async () => {
  const { b, house, close } = await open();
  const [app, other] = [await listening('<title>the app</title>'), await listening('<title>another program</title>')];
  await put(b.paths.root, { 'state/token.txt': 'SECRET', 'live/tests/a.spec.ts': 'SECRET' });
  const lent = await house.lend([app.url]);
  const browser = await chromium.connect(lent.endpoint); // as the test runner does
  try {
    const visit = async (to: string, proxy?: string): Promise<string> => {
      const context = await browser.newContext(proxy ? { proxy: { server: proxy, bypass: '<-loopback>' } } : {});
      const page = await context.newPage();
      return page.goto(to, { timeout: 10_000 }).then(() => page.content(), () => 'refused').finally(() => context.close());
    };
    expect(await visit(app.url)).toContain('the app');
    expect(await visit(other.url)).toBe('refused');
    expect(await visit('http://192.0.2.1/', other.url)).toBe('refused');
    for (const file of [join(b.paths.state, 'token.txt'), join(b.paths.live, 'tests/a.spec.ts'), join(HARNESS_ROOT, '../README.md'), join(HARNESS_ROOT, 'config'), '/etc/shadow', '/root', '/var', '/run']) {
      expect([file, await visit(`file://${file}`)]).toEqual([file, 'refused']);
    }
    // what is there, as the browser itself lists it: the system and the browser, no folder of a person or of a build
    const top = await visit('file:///tmp/');
    expect(top).not.toContain('mobigen-test-');
    // the browser's own protocol saves and loads past the page's rules
    const session = await browser.newBrowserCDPSession();
    const { targetId } = await session.send('Target.createTarget', { url: other.url });
    await new Promise((done) => setTimeout(done, 500));
    await session.send('Target.closeTarget', { targetId });
    expect(other.asked()).toBe(0);
  } finally {
    await browser.close();
    await lent.stop();
    await close();
    app.close();
    other.close();
  }
});

test('a page is online although its box has no network, and a test can take it offline and back', { timeout: 60_000 }, async () => {
  const app = await listening('<html>app</html>');
  const { house, close } = await open();
  try {
    const seen = await house.use(app.url, {}, async (context) => {
      const page = await context.newPage();
      await page.goto(app.url);
      const online = () => page.evaluate('navigator.onLine');
      const first = await online(); // an app that is told it is offline sends no call, and every test of it fails
      await context.setOffline(true);
      const off = await online();
      await context.setOffline(false);
      return [first, off, await online()];
    });
    expect(seen).toEqual([true, false, true]);
  } finally {
    app.close();
    await close();
  }
});

test('the harness looks at an app through its own browser: a picture, a recording, and another browser after one that died', { timeout: 90_000 }, async () => {
  const { b, house, close } = await open();
  const app = await listening('<body style="background:#c00"><h1>the app</h1></body>');
  try {
    const shot = (): Promise<Buffer> => house.use(app.url, { viewport: { width: 200, height: 200 } }, async (context) => {
      const page = await context.newPage();
      await page.goto(app.url);
      return page.screenshot();
    });
    expect((await shot()).subarray(1, 4).toString()).toBe('PNG');
    if (await house.canRecord()) {
      const video = join(b.base, 'seen.webm');
      await house.use(app.url, { recordVideo: { dir: b.base } }, async (context) => {
        const page = await context.newPage();
        await page.goto(app.url);
        await page.waitForTimeout(300);
        await context.close();
        await page.video()!.saveAs(video);
      });
      expect((await stat(video)).size).toBeGreaterThan(1000);
    }
    const first = await house.open(app.url);
    const died = new Promise((done) => first.once('disconnected', done));
    await first.newBrowserCDPSession().then((s) => s.send('Browser.close')).catch(() => undefined);
    await died;
    expect((await shot()).length).toBeGreaterThan(100);
  } finally {
    await close();
    app.close();
  }
});

test('the browser leaves Ctrl+C to the build: it does not end the process before the build has paused', { timeout: 60_000 }, async () => {
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const;
  const before = signals.map((s) => process.listenerCount(s));
  const { house, close } = await open();
  try {
    await house.open(null);
    expect(signals.map((s) => process.listenerCount(s))).toEqual(before);
  } finally {
    await close();
  }
});
