/** One pretend phone: its own browser context, so its own storage (design 3.3). */
import type { Browser, BrowserContext, Locator, Page } from '@playwright/test';
import { dirname, join } from 'node:path';
import type { MdeSwitches, StartingState } from '../contract';
import { sourceStack } from '../source-map';
import { frontLocator } from './front';
import { pickIn, pressTo } from './stepper';

declare global { interface Window { __mde?: MdeSwitches } }

export const SIZES = { small: { width: 360, height: 740 }, large: { width: 430, height: 932 } } as const;
const OPEN_LIMIT_MS = 30_000;
const IDLE_LIMIT_MS = 10_000;

export interface Phone {
  user: string | null;
  page: Page;
  /** Opens a screen by its route name, as a jump inside the app. */
  open(route: string, values?: Record<string, unknown>): Promise<void>;
  /** Looked up in the front screen only. */
  id(testID: string): Locator;
  /** the ID, or what `id` gave for it */
  type(testID: string | Locator, text: string): Promise<void>;
  back(): Promise<void>;
  link(address: string): Promise<void>;
  /** A message arrives and is touched. */
  message(id: string, values?: Record<string, unknown>): Promise<void>;
  screen(): Promise<{ screen: string; route: string; values: Record<string, unknown> }>;
  internet(state: 'on' | 'off' | 'server_down'): Promise<void>;
  look(how: Parameters<MdeSwitches['look']>[0]): Promise<void>;
  idle(): Promise<void>;
  close(): Promise<void>;
  /** The app is started again on the same phone: its storage is kept. */
  openAgain(): Promise<void>;
}

export interface PhoneSetup {
  browser: Browser; url: string; number: number; user: string | null; state: StartingState;
  now(): Promise<string>; held(): boolean; fault(text: string): void;
  motion?: boolean; // motion on, unless the starting state says otherwise
  recordTo?: string | null; // a video of this phone, as a file name without its ending
}
export type OwnPhone = Phone & { end(): Promise<void>; isOpen(): boolean };

export async function openPhone(setup: PhoneSetup): Promise<OwnPhone> {
  const device = setup.state.device ?? {};
  const viewport = SIZES[device.size ?? 'small'];
  const context: BrowserContext = await setup.browser.newContext({
    viewport, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block',
    colorScheme: device.look ?? 'light', reducedMotion: (device.reduced_motion ?? !setup.motion) ? 'reduce' : 'no-preference',
    ...(setup.recordTo ? { recordVideo: { dir: dirname(setup.recordTo), size: viewport } } : {}),
  });
  const pages: Page[] = []; // closing the app and opening it again makes a new page, with a video of its own
  const home = new URL(setup.url);
  await context.route((address) => address.origin !== home.origin && /^https?:$/.test(address.protocol), async (route) => {
    setup.fault(`outside request: ${route.request().url()}`);
    await route.abort();
  });

  const start = async (): Promise<Page> => {
    const page = await context.newPage();
    pages.push(page);
    // a page error names positions in the bundle; the export this run serves has its maps (run from the app's folder)
    page.on('pageerror', (error) => setup.fault(`page error: ${sourceStack(error.stack ?? error.message, join(process.cwd(), '.out', 'web')).stack}`));
    page.on('console', (line) => {
      if (line.type() !== 'error') return;
      // The browser itself writes a line for every 4xx answer; named failures are normal here.
      if (line.text().startsWith('Failed to load resource') && line.location().url.includes('/api/')) return;
      setup.fault(`console error: ${line.text()}`);
    });
    await page.goto(`${setup.url}/?phone=${setup.number}`, { timeout: OPEN_LIMIT_MS });
    try {
      await page.waitForFunction(() => window.__mde?.ready === true, undefined, { timeout: OPEN_LIMIT_MS });
    } catch (cause) {
      throw new Error('error app_not_ready: window.__mde.ready did not become true. Is the export built with EXPO_PUBLIC_MDE_MODE=test, and does the app start?', { cause });
    }
    return page;
  };
  const setClock = async (page: Page) => {
    const now = await setup.now();
    await page.evaluate(([moment, held]) => {
      window.__mde!.clock.set(moment as string);
      if (held) window.__mde!.clock.hold(); else window.__mde!.clock.release();
    }, [now, setup.held()] as const);
  };

  const phone: OwnPhone = {
    user: setup.user,
    page: await start(),
    isOpen: () => !phone.page.isClosed(),
    async open(route, values = {}) {
      await phone.idle();
      await phone.page.evaluate(([name, given]) => window.__mde!.go(name, given), [route, values] as const);
      await phone.idle();
    },
    id: (testID) => frontLocator(phone.page, testID, () => phone.idle()),
    async type(testID, text) {
      const more = typeof testID === 'string' ? phone.id(`${testID}.more`) : null;
      if (more && await more.count()) await pressTo(phone, testID as string, Number(text));
      // a group of choices has no field to write in: its options are `<ID>:<value>`
      else if (typeof testID === 'string' && await phone.id(testID).getAttribute('role', { timeout: 5_000 }).catch(() => null) === 'radiogroup') await pickIn(phone, testID, text);
      else await (typeof testID === 'string' ? phone.id(testID) : testID).fill(text);
    },
    async back() { await phone.idle(); await phone.page.goBack(); await phone.idle(); },
    async link(address) {
      const asked = new URL(address, `${setup.url}/`);
      const path = /^https?:$/.test(asked.protocol) ? asked.pathname : `/${address.replace(/^[a-z][\w+.-]*:\/*/i, '')}`;
      const at = new URL(path + asked.search, setup.url);
      at.searchParams.set('phone', String(setup.number));
      await phone.page.goto(at.toString(), { timeout: OPEN_LIMIT_MS });
      await phone.page.waitForFunction(() => window.__mde?.ready === true, undefined, { timeout: OPEN_LIMIT_MS });
      await setClock(phone.page);
      await phone.idle();
    },
    async message(id, values = {}) {
      await phone.page.evaluate(([name, given]) => window.__mde!.message(name, given), [id, values] as const);
      await phone.idle();
    },
    screen: () => phone.page.evaluate(() => window.__mde!.screen()),
    async internet(state) { await phone.page.evaluate((to) => window.__mde!.internet(to), state); await phone.idle(); },
    async look(how) { await phone.page.evaluate((to) => window.__mde!.look(to), how); await phone.idle(); },
    async idle() {
      const seen = await phone.page.evaluate((limit) => window.__mde!.idle(limit), IDLE_LIMIT_MS);
      if (!seen.idle) throw new Error(`error not_idle: after ${IDLE_LIMIT_MS} ms the phone of ${setup.user ?? 'nobody'} still waits for: ${seen.waitingFor.join(', ') || 'something it does not name'}`);
    },
    async close() { if (!phone.page.isClosed()) { await phone.idle(); await phone.page.close(); } },
    async openAgain() { await phone.close(); phone.page = await start(); await setClock(phone.page); await phone.idle(); },
    async end() {
      await context.close();
      if (!setup.recordTo) return;
      // the browser runs as a server of its own, so a video is fetched from it, after its page is closed
      for (const [i, page] of pages.entries()) await page.video()?.saveAs(`${setup.recordTo}${i ? `-${i + 1}` : ''}.webm`);
    },
  };
  const state: StartingState = { ...setup.state, user: setup.user };
  await phone.page.evaluate((given) => window.__mde!.load(given), state);
  await setClock(phone.page);
  if (device.text_scale && device.text_scale > 1) await phone.look({ largeText: true });
  await phone.idle();
  return phone;
}
