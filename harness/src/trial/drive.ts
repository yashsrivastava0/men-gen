/** Drives the app in a page through window.__mde: load a state, open a route, wait until idle, read the console. */
import type { Page } from 'playwright';
import { messageOf } from '../core/index.ts';
import { clean, short } from './common.ts';
import type { AppModel, RunningApp, ScreenModel, StartingState, Switches } from './types.ts';

const READY_MS = 20_000;
export const IDLE_MS = 8_000;
const CIRCLE = 12; // more moves than this while one route opens is a redirect circle

export interface Ears { console: string[]; outside: string[]; take(): string[] }

/** Collects console errors, uncaught errors and requests that leave this computer. */
export function listen(page: Page, ...folders: string[]): Ears {
  const ears: Ears = { console: [], outside: [], take: () => ears.console.splice(0) };
  const add = (text: string) => ears.console.push(short(clean(text, ...folders).replace(/\s+/g, ' ').trim(), 400));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // the browser itself writes a line for every 4xx answer; named failures of a call are normal
    if (m.text().startsWith('Failed to load resource') && m.location().url.includes('/api/')) return;
    add(m.text());
  });
  page.on('pageerror', (e) => add(`${e.name}: ${e.message}`));
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^https?:$/.test(url.protocol) && !['127.0.0.1', 'localhost'].includes(url.hostname)) ears.outside.push(url.hostname);
  });
  return ears;
}

/** Loads the app and waits for the switches. Throws a plain sentence when the app never gets ready. */
export async function openApp(page: Page, running: RunningApp, path = ''): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __moves: number };
    w.__moves = 0;
    for (const name of ['pushState', 'replaceState'] as const) {
      const real = history[name].bind(history);
      history[name] = (...args: Parameters<History['pushState']>) => {
        w.__moves += 1;
        real(...args);
      };
    }
  });
  await page.goto(`${running.url}${path}`, { waitUntil: 'load', timeout: READY_MS });
  await page.waitForFunction(() => (window as unknown as { __mde?: Switches }).__mde?.ready === true, undefined, { timeout: READY_MS });
}

/** Server side first, then the phone side. */
export async function loadState(page: Page, running: RunningApp, state: StartingState): Promise<void> {
  const answer = await fetch(`${running.url}/__test/load`, {
    method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state), signal: AbortSignal.timeout(20_000),
  });
  if (!answer.ok) throw new Error(`the starting state was refused: ${short(await answer.text())}`);
  await page.evaluate((s) => (window as unknown as { __mde: Switches }).__mde.load(s), state);
}

export async function go(page: Page, route: string, values: Record<string, unknown>): Promise<void> {
  await page.evaluate(([r, v]) => {
    (window as unknown as { __moves: number }).__moves = 0;
    (window as unknown as { __mde: Switches }).__mde.go(r, v);
  }, [route, values] as const);
}

export async function idle(page: Page): Promise<{ idle: boolean; waitingFor: string[]; circle: boolean }> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<{ idle: boolean; waitingFor: string[] }>((resolve) => {
    timer = setTimeout(() => resolve({ idle: false, waitingFor: ['the page does not answer'] }), IDLE_MS + 4000);
  });
  const answer = await Promise.race([page.evaluate((ms) => (window as unknown as { __mde: Switches }).__mde.idle(ms), IDLE_MS), late])
    .catch((error: unknown) => ({ idle: false, waitingFor: [short(messageOf(error), 120)] }))
    .finally(() => clearTimeout(timer));
  const moves = await page.evaluate(() => (window as unknown as { __moves?: number }).__moves ?? 0).catch(() => 0);
  return { ...answer, circle: moves > CIRCLE };
}

export const front = (page: Page) => page.evaluate(() => (window as unknown as { __mde: Switches }).__mde.screen());
export const rootOf = (page: Page, screen: string) => page.locator(`[data-testid="${screen}"]:visible`).last();

interface DemoUser { id: string; role?: string; roles?: string[] }

/** People of the demo data who may open this screen, the likeliest first; null when nobody has to be signed in. */
export async function usersFor(running: RunningApp, model: AppModel, screen: ScreenModel): Promise<(string | null)[]> {
  const raw = (await readJson(`${running.url}/__demo/users`)) as DemoUser[] | { users?: DemoUser[] } | null;
  const users = Array.isArray(raw) ? raw : (raw?.users ?? []);
  const allowed = new Set(screen.who.flatMap((w) => [w, model.roles[w]?.name ?? w]).map((w) => w.toLowerCase()));
  const fits = users.filter((u) => !allowed.size || [u.role, ...(u.roles ?? [])].some((r) => r && allowed.has(r.toLowerCase())));
  const ids = [...fits, ...users.filter((u) => !fits.includes(u))].map((u) => u.id).slice(0, 3);
  if (screen.sign_in === 'not_needed') return [null, ...ids.slice(0, 1)];
  if (screen.sign_in === 'either') return [...ids.slice(0, 1), null];
  return ids.length ? ids : [null];
}

/** Values a route needs, taken from saved rows: task_id is the id of a Task because a call says so, or by its name. */
export async function valuesFor(running: RunningApp, model: AppModel, screen: ScreenModel, rows: Record<string, Record<string, unknown>[]> = {}): Promise<Record<string, unknown>> {
  const values: Record<string, unknown> = {};
  for (const need of screen.needs) {
    const refs = Object.values(model.calls).map((c) => c.in[need.name]?.ref ?? '').filter((r) => r.includes('.'));
    const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '');
    const byName = Object.keys(model.things).find((t) => plain(t) === plain(need.name.replace(/_id$/, '')));
    const [thing, field = 'id'] = refs[0]?.split('.') ?? (byName ? [byName, 'id'] : []);
    if (!thing) continue;
    const saved = rows[thing]?.length ? rows[thing] : await rowsOf(running, thing);
    const demo = model.demo.rows.filter((r) => r.thing === thing).map((r) => r.values);
    const row = saved?.[0] ?? demo[0];
    if (row?.[field] !== undefined) values[need.name] = row[field];
  }
  return values;
}

async function rowsOf(running: RunningApp, thing: string): Promise<Record<string, unknown>[]> {
  const raw = await readJson(`${running.url}/__test/data?thing=${encodeURIComponent(thing)}`);
  if (Array.isArray(raw)) return raw as Record<string, unknown>[];
  const rows = (raw as { rows?: unknown } | null)?.rows;
  return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
}

export async function readJson(url: string): Promise<unknown> {
  return fetch(url, { signal: AbortSignal.timeout(10_000), redirect: 'error' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
}
