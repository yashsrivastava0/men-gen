/** The tool `tap`: one finger on the running app. The session keeps the app's state between calls until the task closes (design 5.3). */
import type { BrowserContext, Page } from 'playwright';
import { HarnessError, messageOf } from '../core/index.ts';
import { sourceKey } from './build-web.ts';
import { DEVICES, contextOptions } from './browser.ts';
import { clean } from './common.ts';
import { front, idle, listen, readJson, rootOf } from './drive.ts';
import type { Ears } from './drive.ts';
import { openAt, zoneFor } from './look.ts';
import { problemLines } from './session.ts';
import type { Trials } from './session.ts';
import type { Slot } from './slots.ts';
import type { RunningApp, TrialService } from './types.ts';

type TapInput = Parameters<TrialService['tap']>[0];
/** `built` is the source key of the app that is running; `asked` is how the session was opened, for opening it again. */
interface Session { slot: Slot; running: RunningApp; context: BrowserContext; page: Page; ears: Ears; key: string; built: string; asked: Pick<TapInput, 'screen' | 'state'> }
interface Seen { route: string; text: string; calls: string[] }

export function createTap(trials: Trials, openSessions: Map<string, Session>, root: string) {
  const close = async (task: string): Promise<void> => {
    const session = openSessions.get(task);
    if (!session) return;
    openSessions.delete(task);
    await session.context.close().catch(() => undefined); // the browser may already be gone
    await session.running.stop();
    await session.slot.release();
  };

  async function open(o: TapInput, key: string): Promise<Session | string> {
    await close(o.task.id);
    if (!o.task.copy) return 'tap: did-not-run  this task has no copy of the app';
    const slot = await trials.slots.take();
    let running: RunningApp | null = null;
    let context: BrowserContext | null = null;
    let ears: Ears | null = null;
    try {
      const built = await trials.buildWeb(o.task.copy, { mode: 'test' });
      if (!built.ok) {
        trials.logs.add(o.task.id, 'build', problemLines(built.problems));
        await slot.release();
        return `tap: did-not-run  the app does not build\n${problemLines(built.problems).join('\n')}`;
      }
      running = await trials.serve(built.app, { mode: 'test', dataDir: slot.dataDir, logFile: slot.logFile, onLine: (line) => trials.logs.add(o.task.id, 'server', [line]) });
      context = await (await trials.browsers.open(running.url)).newContext(contextOptions('web-small', { zone: await zoneFor({ testsDir: o.testsDir, screen: o.screen ?? o.task.screen ?? '', ...(o.state ? { state: o.state } : {}) }), language: o.model.app.languages[0] ?? 'en' }));
      const page = await context.newPage();
      ears = listen(page, root);
      const asked = { ...(o.screen === undefined ? {} : { screen: o.screen }), ...(o.state === undefined ? {} : { state: o.state }) };
      const session: Session = { slot, running, context, page, ears, key, built: built.app.key, asked };
      await openAt(page, running, { model: o.model, testsDir: o.testsDir, screen: o.screen ?? o.task.screen ?? '', ...(o.state ? { state: o.state } : {}) });
      await idle(page);
      openSessions.set(o.task.id, session);
      return session;
    } catch (error) {
      if (ears) trials.logs.add(o.task.id, 'console', ears.take());
      await context?.close().catch(() => undefined);
      await running?.stop();
      await slot.release();
      throw error;
    }
  }

  const see = async (s: Session): Promise<Seen> => {
    const raw = await readJson(`${s.running.url}/__test/calls`);
    const rows = (Array.isArray(raw) ? raw : ((raw as { calls?: unknown[] } | null)?.calls ?? [])) as { call: string; values?: Record<string, unknown>; result: string; by?: string }[];
    const at = await front(s.page);
    return {
      route: `${at.screen} ${at.route}`,
      text: await s.page.evaluate(() => [...document.querySelectorAll('[data-testid],input,textarea')].map((e) => `${e.getAttribute('data-testid')}|${(e as HTMLInputElement).value ?? ''}|${(e as HTMLElement).innerText}|${e.getAttribute('aria-disabled')}|${e.getAttribute('aria-checked')}`).join('\n')),
      calls: rows.filter((r) => r.by !== 'refresh').map((r) => `${r.call}(${Object.entries(r.values ?? {}).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')}) ${r.result}`),
    };
  };

  async function act(s: Session, o: TapInput): Promise<void> {
    const { page } = s;
    if (o.action === 'back') return void (await page.goBack({ timeout: 5000 }));
    if (o.action === 'wait') return page.waitForTimeout(1000);
    if ((o.action === 'swipe' || o.action === 'scroll') && !o.id) {
      const { width, height } = DEVICES['web-small'];
      await page.mouse.move(width / 2, height / 2);
      const step = height * 0.6;
      const ways: Record<string, readonly [number, number]> = { up: [0, -step], left: [-step, 0], right: [step, 0], down: [0, step] };
      const [x, y] = ways[o.direction ?? 'down'] ?? [0, step];
      return page.mouse.wheel(x, y);
    }
    if (!o.id) throw new HarnessError('bad_args', `${o.action} needs the id of an element`);
    const { screen } = await front(page);
    const inside = rootOf(page, screen).locator(`[data-testid="${o.id.replaceAll('"', '\\"')}"]:visible`).first();
    const target = (await inside.count()) ? inside : page.locator(`[data-testid="${o.id.replaceAll('"', '\\"')}"]:visible`).last(); // the bar, a sheet
    if (!(await target.count())) {
      const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].filter((e) => e.getClientRects().length).map((e) => e.getAttribute('data-testid')));
      throw new HarnessError('not_found', `${o.id} is not on the screen. Here are: ${[...new Set(ids)].sort().slice(0, 60).join(', ') || 'no testIDs'}`);
    }
    await target.scrollIntoViewIfNeeded({ timeout: 3000 });
    if (o.action === 'scroll') return;
    const cover = await target.evaluate((e) => {
      const b = e.getBoundingClientRect();
      const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return !top || e.contains(top) || top.contains(e) ? '' : (top.closest('[data-testid]')?.getAttribute('data-testid') ?? 'something without a testID');
    });
    if (cover) throw new HarnessError('refused', `${o.id} is covered by ${cover}. A person cannot touch it`);
    if (o.action === 'type') {
      const field = (await target.evaluate((e) => e.matches('input,textarea'))) ? target : target.locator('input,textarea').first();
      return field.fill(o.text ?? '', { timeout: 5000 });
    }
    const box = await target.boundingBox();
    if (!box) throw new HarnessError('not_found', `${o.id} has no size`);
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    if (o.action === 'press') return page.mouse.click(x, y); // a disabled button takes the touch too, as on a phone
    const ways: Record<string, readonly [number, number]> = { left: [-150, 0], right: [150, 0], up: [0, -150], down: [0, 150] };
    const move = ways[o.direction ?? 'left'] ?? [-150, 0];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + move[0], y + move[1], { steps: 8 });
    await page.mouse.up();
  }

  const tap: TrialService['tap'] = async (o) => {
    const key = `${o.screen ?? ''}|${o.state ?? ''}`;
    let session = openSessions.get(o.task.id);
    let opened = false;
    try {
      if (session) trials.slots.unpark(session.slot);
      // the worker may have edited files since: the old build must not answer for the new code
      const stale = session !== undefined && o.task.copy !== null && (await sourceKey(o.task.copy, 'test')) !== session.built;
      if (!session || stale || o.state !== undefined || (o.screen !== undefined && session.key !== key)) {
        const again = session && o.screen === undefined && o.state === undefined ? { ...o, ...session.asked } : o;
        const made = await open(again, `${again.screen ?? ''}|${again.state ?? ''}`);
        if (typeof made === 'string') return { ok: false, text: made };
        session = made;
        opened = true;
      }
      const before = await see(session); // errors from the opening, or from since the last tap, stay to be told now
      await act(session, o);
      const rest = await idle(session.page);
      const after = await see(session);
      const errors = [...new Set(session.ears.take())];
      trials.logs.add(o.task.id, 'console', errors);
      const calls = after.calls.slice(before.calls.length);
      const nothing = before.route === after.route && before.text === after.text && !calls.length;
      const text = [
        `tap: ${o.action}${o.id ? ` ${o.id}` : ''}${opened ? ' (the app was opened new for this)' : ''}`,
        ...(nothing ? ['nothing changed'] : [`route: ${before.route === after.route ? `${after.route} (the same)` : `${before.route} -> ${after.route}`}`, `calls: ${calls.join('; ') || 'none'}`]),
        ...(rest.idle ? [] : [`never at rest: ${rest.waitingFor.join(', ')}`]),
        `console: ${errors.join(' | ') || 'none'}`,
      ].join('\n');
      return { ok: true, text };
    } catch (error) {
      const say = clean(messageOf(error), root).split('\n')[0] ?? '';
      return { ok: false, text: error instanceof HarnessError && ['not_found', 'bad_args', 'refused'].includes(error.code) ? `error ${error.code}: ${say}` : `tap: did-not-run  ${say}` };
    } finally {
      const open = openSessions.get(o.task.id);
      if (open) await trials.slots.park(open.slot, () => close(o.task.id));
    }
  };
  return { tap, close };
}
export type { Session };
