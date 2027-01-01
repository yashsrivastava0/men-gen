import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';
import { findBrowser } from '../../../src/core/index.ts';
import { BrowserHouse } from '../../../src/trial/browser.ts';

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

test('a page reaches nothing outside, also not through the proxy of this machine', { timeout: 60_000 }, async () => {
  let asked = 0;
  const proxy = createServer((socket) => { asked += 1; socket.destroy(); });
  await new Promise<void>((done) => proxy.listen(0, '127.0.0.1', done));
  const url = `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`;
  const names = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy'];
  const before = names.map((n) => process.env[n]);
  names.forEach((n) => { process.env[n] = url; });
  const house = new BrowserHouse();
  try {
    const answers = await house.use({}, async (context) => {
      const page = await context.newPage();
      return page.evaluate(async () => {
        const go = (to: string): Promise<string> => fetch(to, { mode: 'no-cors' }).then(() => 'open', () => 'refused');
        return [await go('https://example.com/'), await go('http://example.com/')];
      });
    });
    expect([...answers, asked]).toEqual(['refused', 'refused', 0]);
  } finally {
    await house.close();
    proxy.close();
    names.forEach((n, i) => { if (before[i] === undefined) delete process.env[n]; else process.env[n] = before[i]; });
  }
});
