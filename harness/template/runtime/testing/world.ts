/** One world for each test: saved data, phones, clock and forced failures (design 3.3). */
import type { Browser } from '@playwright/test';
import { basename, dirname, join } from 'node:path';
import type { StartingState } from '../contract';
import { openPhone, type OwnPhone, type Phone } from './phone';
import { serverLink, type ServerLink } from './server-link';
import { readState } from './states';

export interface World extends Pick<ServerLink, 'as' | 'calls' | 'allCalls' | 'data' | 'added' | 'messages' | 'delay' | 'session'> {
  load(state: string | StartingState): Promise<void>;
  phone(user?: string | null): Promise<Phone>;
  fail(call: string, code: string, times?: number): Promise<void>;
  internet(state: 'on' | 'off' | 'server_down'): Promise<void>;
  link(address: string): Promise<void>;
  idle(): Promise<void>;
  /** This test expects such an error line; it does not fail the test. */
  allow(pattern: RegExp): void;
  /** Server and every open phone move together. Held from the start of a test. */
  clock: { now(): Promise<string>; set(moment: string): Promise<void>; advance(ms: number): Promise<void>; hold(): Promise<void>; release(): Promise<void> };
}
export type OwnWorld = World & { faults(): string[]; end(): Promise<void> };

const STEP_MS = 1000;

/** `<journey>.<test title>` in the folder the harness gives; a journey lies in journeys/<ID>/ or is named by its file. */
function recording(testFile: string, title: string): string | null {
  const to = process.env.MDE_VIDEO_DIR;
  if (!to) return null;
  const folder = basename(dirname(testFile));
  const journey = folder === 'journeys' ? basename(testFile).split('.')[0] : folder;
  return join(to, `${journey}.${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}`);
}

export function createWorld(browser: Browser, url: string, testFile: string, run: { motion?: boolean; title?: string } = {}): OwnWorld {
  const link = serverLink(url);
  let state: StartingState = { base: 'typical' };
  let phones: OwnPhone[] = [];
  let held = true;
  let loaded = false;
  const seen: string[] = [];
  const film = run.motion ? recording(testFile, run.title ?? '') : null;
  let filmed = 0;
  const allowed: RegExp[] = [];
  const open = () => phones.filter((phone) => phone.isOpen());
  const onPhones = async (act: (phone: OwnPhone) => Promise<unknown>) => { for (const phone of open()) await act(phone); };
  const endPhones = async () => { for (const phone of phones) await phone.end(); phones = []; };

  const world: OwnWorld = {
    as: link.as, calls: link.calls, allCalls: link.allCalls, data: link.data, added: link.added, messages: link.messages,
    delay: link.delay, session: link.session,
    async load(given) {
      await endPhones();
      state = readState(given, testFile);
      await link.load(state);
      held = true;
      await link.clock(state.now ? { set: state.now, hold: true } : { hold: true });
      loaded = true;
    },
    async phone(user) {
      if (!loaded) await world.load({ base: 'typical' });
      const who = user === undefined ? state.user ?? null : user;
      const phone = await openPhone({
        browser, url: link.url, number: phones.length + 1, user: who, state,
        now: () => link.clock({}), held: () => held, fault: (text) => seen.push(text),
        motion: run.motion ?? false, recordTo: film && `${film}.phone${++filmed}`,
      });
      phones.push(phone);
      if (state.internet && state.internet !== 'on') await phone.internet(state.internet);
      return phone;
    },
    async fail(call, code, times = 1) { await link.fail(call, code, times); },
    async internet(to) { state = { ...state, internet: to }; await onPhones((phone) => phone.internet(to)); },
    async link(address) {
      const phone = open().at(-1);
      if (!phone) throw new Error('error no_phone: a link needs an open phone. Call world.phone(user) first.');
      await phone.link(address);
    },
    async idle() { await onPhones((phone) => phone.idle()); await link.idle(); },
    allow(pattern) { allowed.push(pattern); },
    clock: {
      now: () => link.clock({}),
      async set(moment) {
        await link.clock({ set: moment });
        await onPhones((phone) => phone.page.evaluate((to) => window.__mde!.clock.set(to), moment));
        await world.idle();
      },
      /** In small steps, so that a refresh of the app falls between two jobs of the server as in real life. */
      async advance(ms) {
        await world.idle();
        const step = Math.max(STEP_MS, Math.ceil(ms / 60));
        for (let left = ms; left > 0; left -= step) {
          const now = Math.min(left, step);
          await link.clock({ advance: now });
          await onPhones((phone) => phone.page.evaluate((by) => window.__mde!.clock.advance(by), now));
        }
        await world.idle();
      },
      async hold() { held = true; await link.clock({ hold: true }); await onPhones((p) => p.page.evaluate(() => window.__mde!.clock.hold())); },
      async release() { held = false; await link.clock({ release: true }); await onPhones((p) => p.page.evaluate(() => window.__mde!.clock.release())); },
    },
    faults: () => seen.filter((text) => !allowed.some((pattern) => pattern.test(text))),
    end: endPhones,
  };
  return world;
}
