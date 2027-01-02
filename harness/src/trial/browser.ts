/**
 * One Chromium for the whole process, a fresh context for each use, started again if it dies. It runs as a server so
 * that the test runner (a child inside the sandbox) can use the same browser from outside the sandbox.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import type { Browser, BrowserContext, BrowserContextOptions, BrowserServer } from 'playwright';
import { HarnessError, findBrowser, messageOf } from '../core/index.ts';

export const DEVICES = {
  'web-small': { width: 360, height: 740 },
  'web-large': { width: 430, height: 932 },
} as const;
export type WebDevice = keyof typeof DEVICES;

/** The browser shows model-written pages, so it gets no key of ours, and no proxy that would lead it out. */
const browserEnv = (): Record<string, string> => Object.fromEntries(
  ['PATH', 'HOME', 'TMPDIR', 'LANG', 'PLAYWRIGHT_BROWSERS_PATH'].flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])));
const CLOSED = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost', '--no-proxy-server'];

const INSTALL = 'node_modules/.bin/playwright install chromium';

export class BrowserHouse {
  private server: BrowserServer | null = null;
  private browser: Promise<Browser> | null = null;
  private records: Promise<boolean> | null = null;

  /** Nothing outside this computer can be reached, not even by name. */
  private async start(): Promise<Browser> {
    try {
      const executablePath = findBrowser(chromium.executablePath());
      if (!executablePath) throw new Error("Executable doesn't exist");
      this.server = await chromium.launchServer({
        headless: true, host: '127.0.0.1', executablePath, env: browserEnv(), args: CLOSED,
        // else Playwright ends this whole process at the first Ctrl+C, before the build has paused; it still closes the browser at the end
        handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
      });
      const browser = await chromium.connect(this.server.wsEndpoint());
      browser.on('disconnected', () => (this.browser = null));
      return browser;
    } catch (error) {
      this.browser = null;
      await this.server?.kill().catch(() => undefined);
      const text = messageOf(error);
      const missing = /Executable doesn't exist|playwright install/i.test(text);
      throw new HarnessError('not_run', missing ? `The test browser is not installed. Run in harness/: ${INSTALL}` : `The test browser did not start: ${text.split('\n')[0]}`);
    }
  }

  async open(): Promise<Browser> {
    this.browser ??= this.start();
    return this.browser;
  }

  /** Playwright records with a program of its own that is downloaded apart; without it a page with a recording never opens. */
  canRecord(): Promise<boolean> {
    return (this.records ??= (async () => {
      const dir = await mkdtemp(join(tmpdir(), 'mobigen-video-'));
      try {
        await this.use({ recordVideo: { dir } }, (context) => context.newPage());
        return true;
      } catch {
        return false;
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    })());
  }

  async endpoint(): Promise<string> {
    await this.open();
    return this.server!.wsEndpoint();
  }

  /** The context is closed whatever happens inside. */
  async use<T>(options: BrowserContextOptions, job: (context: BrowserContext) => Promise<T>): Promise<T> {
    const context = await (await this.open()).newContext(options);
    try {
      return await job(context);
    } finally {
      await context.close().catch(() => undefined); // the browser may be gone; then so is the context
    }
  }

  async close(): Promise<void> {
    const browser = this.browser;
    this.browser = null;
    await browser?.then((b) => b.close()).catch(() => undefined);
    await this.server?.close().catch(() => undefined);
    this.server = null;
  }
}

export function contextOptions(device: WebDevice, o: { language?: string; dark?: boolean; zone?: string } = {}): BrowserContextOptions {
  return {
    viewport: { ...DEVICES[device] }, deviceScaleFactor: 2, hasTouch: true, timezoneId: o.zone ?? 'UTC', reducedMotion: 'reduce',
    colorScheme: o.dark ? 'dark' : 'light', serviceWorkers: 'block', ...(o.language ? { locale: o.language } : {}),
  };
}
