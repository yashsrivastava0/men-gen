/** The start test: every route opens as the right person, shows its screen, and leaves a clean console. It only reads: saved data stays as it is. */
import type { Page } from 'playwright';
import { messageOf } from '../core/index.ts';
import type { BrowserHouse } from './browser.ts';
import { contextOptions } from './browser.ts';
import { clean, problem, short } from './common.ts';
import { front, go, idle, listen, openApp, rootOf, usersFor, valuesFor } from './drive.ts';
import type { Switches, AppModel, Problem, RunningApp, ScreenModel } from './types.ts';

const LANES = 3;

export function createStartTest(browsers: BrowserHouse) {
  return async function startTest(running: RunningApp, model: AppModel, screens?: string[]): Promise<Problem[]> {
    const wanted = (screens ?? Object.keys(model.screens)).filter((id) => !model.removed.includes(id));
    const problems: Problem[] = [];
    const queue = [...wanted];
    if (!queue.length) return [problem('start', 'did-not-run: there is no screen to open')];
    const lane = async () => {
      for (let id = queue.shift(); id; id = queue.shift()) {
        if (id.startsWith('/')) {
          problems.push(...(await openPath(running, id)));
          continue;
        }
        const screen = model.screens[id];
        problems.push(...(screen ? await openScreen(running, model, screen) : [problem('start', `did-not-run: ${id} is not a screen of the app`, { screen: id })]));
      }
    };
    await Promise.all(Array.from({ length: Math.min(LANES, queue.length) }, lane));
    return problems.sort((a, b) => wanted.indexOf(a.screen ?? '') - wanted.indexOf(b.screen ?? ''));
  };

  /** A page that is no screen of the book: the kit gallery, where every state of every component must draw (PLAN section 5). */
  async function openPath(running: RunningApp, path: string): Promise<Problem[]> {
    return browsers.use(running.url, contextOptions('web-large'), async (context) => {
      const page = await context.newPage();
      const ears = listen(page);
      await openApp(page, running, path);
      const rest = await idle(page);
      const drawn = await page.evaluate(() => document.body.innerText.trim().length + document.querySelectorAll('img,svg').length);
      return [
        ...(drawn ? [] : [problem('gallery', `${path} is blank`)]),
        ...(rest.idle ? [] : [problem('gallery', `${path} never comes to rest: ${rest.waitingFor.join(', ')}`)]),
        ...[...new Set(ears.take())].map((line) => problem('gallery', `console: ${line}`)),
      ];
    }).catch((error: unknown) => [problem('gallery', `did-not-run: ${short(clean(messageOf(error)).split('\n')[0] ?? '')}`)]);
  }

  async function openScreen(running: RunningApp, model: AppModel, screen: ScreenModel): Promise<Problem[]> {
    const users = await usersFor(running, model, screen);
    const values = await valuesFor(running, model, screen);
    let first: Problem[] | null = null;
    for (const user of users) {
      const found = await browsers
        .use(running.url, contextOptions('web-small', { language: model.app.languages[0] ?? 'en' }), async (context) => visit(await context.newPage(), running, screen, user, values))
        .catch((error: unknown) => [problem('start', `did-not-run: ${short(clean(messageOf(error)).split('\n')[0] ?? '')}`, { screen: screen.id })]);
      if (!found.length) return [];
      first ??= found;
      if (!found.some((p) => p.symbol === 'elsewhere')) break; // another person changes only where the app lands
    }
    return first ?? [];
  }
}

async function visit(page: Page, running: RunningApp, screen: ScreenModel, user: string | null, values: Record<string, unknown>): Promise<Problem[]> {
  const ears = listen(page);
  const at = (message: string, symbol: string | null = null) => problem('start', message, { screen: screen.id, symbol });
  try {
    await openApp(page, running);
  } catch (error) {
    const said = ears.take();
    return [at(`the app does not start: ${said[0] ?? short(clean(messageOf(error)).split('\n')[0] ?? '')}`)];
  }
  await page.evaluate((u) => (window as unknown as { __mde: Switches }).__mde.signInAs(u), user);
  await idle(page);
  ears.take(); // the first page has its own turn
  await go(page, screen.name, values);
  const waited = await idle(page);
  const found: Problem[] = [];
  if (waited.circle) found.push(at('the app jumps in a circle when this screen opens. Check the redirects of the route'));
  else if (!waited.idle) found.push(at(`the screen never comes to rest: ${waited.waitingFor.join(', ')}`));
  const shown = await front(page).catch(() => null);
  if (!(await rootOf(page, screen.id).isVisible().catch(() => false))) {
    const blank = (await page.evaluate(() => document.body.innerText.trim().length + document.images.length).catch(() => 0)) === 0;
    if (blank) found.push(at('the page is blank'));
    else if (shown && shown.screen !== screen.id) found.push(at(`${screen.id} did not open; the app shows ${shown.screen || 'no screen'}`, 'elsewhere'));
    else found.push(at(`no visible element has the testID ${screen.id}. Put it on the root of the screen`));
  } else if ((await rootOf(page, screen.id).evaluate((n) => (n as HTMLElement).innerText.trim().length + n.querySelectorAll('img,svg,canvas').length)) === 0) {
    found.push(at('the page is blank'));
  }
  for (const line of new Set(ears.take())) found.push(at(`console: ${line}`));
  for (const host of new Set(ears.outside)) found.push(at(`the screen asks ${host} for something. Nothing may leave this computer`));
  return found;
}
