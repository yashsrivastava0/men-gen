/**
 * Chromium for the trials. Each app has one of its own, in a box of its own that reaches only that app's server and
 * holds nothing of the build; each use gets a fresh context. A test run gets a browser for itself: its code holds the
 * whole browser, and must not meet the pages the harness looks at.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import type { Browser, BrowserContext, BrowserContextOptions } from 'playwright';
import type { Processes, RunningProcess } from '../contracts/index.ts';
import { HarnessError, findBrowser, freePort, messageOf } from '../core/index.ts';

export const DEVICES = {
  'web-small': { width: 360, height: 740 },
  'web-large': { width: 430, height: 932 },
} as const;
export type WebDevice = keyof typeof DEVICES;

/** Nothing outside this computer is reached, not even by name; where there is no box (macOS) this is all that closes it. */
const CLOSED = ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost', '--no-proxy-server'];

const INSTALL = 'node_modules/.bin/playwright install chromium';
const INSIDE = fileURLToPath(new URL('./browser-inside.mjs', import.meta.url));
const START_MS = 60_000;

/** Where Playwright keeps its browsers, and beside them the program that records videos. */
function registryOf(wanted: string): string {
  const named = process.env['PLAYWRIGHT_BROWSERS_PATH'];
  return named?.startsWith('/') ? named : ownerOf(wanted);
}
/** The folder that holds Playwright's downloads, when `program` is one of them; else the program's own. */
const ownerOf = (program: string): string => /^(.+)\/chromium[^/]*-\d+\//.exec(program)?.[1] ?? dirname(program);
const portOf = (url: string | null): number => (url === null ? 0 : Number(new URL(url).port));

interface Served { endpoint: string; stop(): Promise<void> }
interface Opened { browser: Browser; stop(): Promise<void> }

export class BrowserHouse {
  private readonly processes: Pick<Processes, 'start'>;
  /** by the port of the app; 0: for a page of no app */
  private readonly opened = new Map<number, Promise<Opened>>();
  private readonly lent = new Set<Served>();
  private records: Promise<boolean> | null = null;
  constructor(processes: Pick<Processes, 'start'>) { this.processes = processes; }

  private async serve(apps: number[]): Promise<Served> {
    let child: RunningProcess | null = null;
    try {
      const wanted = chromium.executablePath();
      const found = findBrowser(wanted);
      if (!found) throw new Error("Executable doesn't exist");
      const program = realpathSync(found);
      const registry = registryOf(wanted);
      const port = await freePort();
      const path = `/${randomBytes(16).toString('hex')}`; // chosen here: nothing the box prints is trusted
      child = await this.processes.start('test-browser', [process.execPath, INSIDE], {
        cwd: '/', sandbox: 'browser', serves: port, ...(apps.length ? { reach: apps } : {}),
        reads: [...new Set([INSIDE, ownerOf(program), registry])].filter(existsSync),
        env: { PLAYWRIGHT_BROWSERS_PATH: registry }, stdin: JSON.stringify({ port, path, program, args: CLOSED }),
      });
      const running = child;
      let timer: NodeJS.Timeout | undefined;
      const late = await Promise.race([
        new Promise<null>((ready) => {
          const look = (): void => { if (/^READY$/m.test(running.output())) ready(null); };
          running.onLine(look);
          look();
        }),
        running.exited.then((code) => running.output().trim() || `it ended with code ${code}`),
        new Promise<string>((done) => { timer = setTimeout(() => done(`no answer after ${START_MS / 1000} s`), START_MS); }),
      ]);
      clearTimeout(timer);
      if (late !== null) throw new Error(late);
      return { endpoint: `ws://127.0.0.1:${port}${path}`, stop: () => running.stop() };
    } catch (error) {
      await child?.stop();
      const text = messageOf(error);
      const missing = /Executable doesn't exist|playwright install/i.test(text);
      throw new HarnessError('not_run', missing ? `The test browser is not installed. Run in harness/: ${INSTALL}` : `The test browser did not start: ${text.split('\n').find((l) => /\w*Error: /.test(l)) ?? text.split('\n')[0]}`);
    }
  }

  private async start(app: number): Promise<Opened> {
    const served = await this.serve(app ? [app] : []);
    try {
      const browser = await chromium.connect(served.endpoint);
      return { browser, stop: async () => { await browser.close().catch(() => undefined); await served.stop(); } };
    } catch (error) {
      await served.stop();
      throw new HarnessError('not_run', `The test browser did not answer: ${messageOf(error).split('\n')[0]}`);
    }
  }

  /** The browser of the app at `url`, started once and again if it died. */
  async open(url: string | null): Promise<Browser> {
    const app = portOf(url);
    let one = this.opened.get(app);
    if (!one) {
      const made = this.start(app);
      one = made;
      this.opened.set(app, made);
      const forget = (): void => { if (this.opened.get(app) === made) this.opened.delete(app); };
      made.then(({ browser, stop }) => {
        browser.on('disconnected', () => { forget(); void stop(); }); // it died: the next use starts another
        if (!browser.isConnected()) forget();
      }, forget);
    }
    return (await one).browser;
  }

  /** A browser for one test run, which the caller stops. It reaches the servers of that run. */
  async lend(urls: string[]): Promise<Served> {
    const served = await this.serve(urls.map(portOf));
    const mine: Served = { endpoint: served.endpoint, stop: async () => { this.lent.delete(mine); await served.stop(); } };
    this.lent.add(mine);
    return mine;
  }

  /** Playwright records with a program of its own that is downloaded apart; without it a page with a recording never opens. */
  canRecord(): Promise<boolean> {
    return (this.records ??= (async () => {
      const dir = await mkdtemp(join(tmpdir(), 'mobigen-video-'));
      try {
        await this.use(null, { recordVideo: { dir } }, (context) => context.newPage());
        return true;
      } catch {
        return false;
      } finally {
        await this.leave(null);
        await rm(dir, { recursive: true, force: true });
      }
    })());
  }

  /** The context is closed whatever happens inside. */
  async use<T>(url: string | null, options: BrowserContextOptions, job: (context: BrowserContext) => Promise<T>): Promise<T> {
    const context = await (await this.open(url)).newContext(options);
    try {
      return await job(context);
    } finally {
      await context.close().catch(() => undefined); // the browser may be gone; then so is the context
    }
  }

  /** The app has stopped: its browser goes with it. */
  async leave(url: string | null): Promise<void> {
    const app = portOf(url);
    const one = this.opened.get(app);
    this.opened.delete(app);
    await one?.then((o) => o.stop()).catch(() => undefined);
  }

  async close(): Promise<void> {
    const all = [...this.opened.values()];
    this.opened.clear();
    await Promise.all([...all.map((one) => one.then((o) => o.stop()).catch(() => undefined)), ...[...this.lent].map((l) => l.stop())]);
  }
}

export function contextOptions(device: WebDevice, o: { language?: string; dark?: boolean; zone?: string } = {}): BrowserContextOptions {
  return {
    viewport: { ...DEVICES[device] }, deviceScaleFactor: 2, hasTouch: true, timezoneId: o.zone ?? 'UTC', reducedMotion: 'reduce',
    colorScheme: o.dark ? 'dark' : 'light', serviceWorkers: 'block', ...(o.language ? { locale: o.language } : {}),
  };
}
