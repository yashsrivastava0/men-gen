/**
 * One Chromium for the whole process, a fresh context for each use, started again if it dies. It runs as a server so
 * that the test runner (a child inside the sandbox) can use the same browser from outside the sandbox.
 */
import { chromium } from 'playwright';
import type { Browser, BrowserContext, BrowserContextOptions, BrowserServer } from 'playwright';
import { HarnessError, messageOf } from '../core/index.ts';

export const DEVICES = {
  'web-small': { width: 360, height: 740 },
  'web-large': { width: 430, height: 932 },
} as const;
export type WebDevice = keyof typeof DEVICES;

const INSTALL = 'node_modules/.bin/playwright install chromium';

export class BrowserHouse {
  private server: BrowserServer | null = null;
  private browser: Promise<Browser> | null = null;

  /** Nothing outside this computer can be reached, not even by name. */
  private async start(): Promise<Browser> {
    try {
      this.server = await chromium.launchServer({
        headless: true, host: '127.0.0.1', ...(process.env['MDE_CHROMIUM'] ? { executablePath: process.env['MDE_CHROMIUM'] } : {}), args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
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
