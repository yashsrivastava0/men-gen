/** The tool `look`: one picture of one screen in one starting state, the words on it, and what code measures (design 5.3, 7.13). */
import { join } from 'node:path';
import sharp from 'sharp';
import { HarnessError, writeAtomic } from '../core/index.ts';
import { DEVICES, contextOptions } from './browser.ts';
import type { WebDevice } from './browser.ts';
import { problem } from './common.ts';
import type { TrialDeps } from './common.ts';
import { NOT_THE_APP, shootElement } from './element.ts';
import { front, go, idle, listen, loadState, openApp, rootOf, usersFor, valuesFor } from './drive.ts';
import type { Ears } from './drive.ts';
import { measureScreen } from './measure.ts';
import { findState, zoneOf } from './states.ts';
import type { Trials } from './session.ts';
import type { AppModel, LookInput, Problem, RunningApp, Switches, TrialService } from './types.ts';
import type { Page } from 'playwright';

const MIN_TARGET = 44;
const TALLEST = 3000;
/** The gallery is long and read part by part: the whole of it, cut into columns this high, so that one picture shows every part at a size that can be judged. */
const COLUMN = 1500;
const GALLERY_TALLEST = COLUMN * 4;
/** The page of parts (template/runtime/shell `kitGallery`): a page of the app, no screen of the book, so it has no starting state. */
const GALLERY = '__kit';
const rootIdOf = (screen: string): string => (screen === GALLERY ? 'kit_gallery' : screen);

/** Opens the app on a screen in a named state; shared by look and tap. */
export async function openAt(page: Page, running: RunningApp, o: { model: AppModel; testsDir: string; screen: string; state?: string }): Promise<string> {
  if (o.screen === GALLERY) {
    await openApp(page, running, `/${GALLERY}`);
    return 'gallery';
  }
  const screen = o.model.screens[o.screen];
  if (!screen) throw new HarnessError('not_found', `there is no screen ${o.screen}. Use a screen ID of the app`);
  const { name, state } = await findState(o.testsDir, o.screen, o.state);
  await openApp(page, running);
  if (state.user === undefined) state.user = (await usersFor(running, o.model, screen))[0] ?? null;
  await loadState(page, running, state);
  const values = { ...(await valuesFor(running, o.model, screen, state.rows as Record<string, Record<string, unknown>[]> | undefined)), ...state.route?.values };
  await page.evaluate((u) => (window as unknown as { __mde: Switches }).__mde.signInAs(u), state.user);
  await go(page, state.route?.name ?? screen.name, values);
  return name;
}

/** Known before the browser context is made: a zone cannot be changed afterwards. */
export const zoneFor = async (o: { testsDir: string; screen: string; state?: string }): Promise<string> => (o.screen === GALLERY ? 'UTC' : zoneOf((await findState(o.testsDir, o.screen, o.state)).state));

/** A little longer than Loading of the template waits before it shows itself. */
const STAND_IN_MS = 350;

export function createLook(deps: TrialDeps, trials: Trials): TrialService['look'] {
  return async (o: LookInput) => {
    type Answer = Awaited<ReturnType<TrialService['look']>>;
    const fail = (text: string, problems: Problem[] = []): Answer => ({ ok: false, picture: null, text, shot: null, problems });
    if (o.device === 'phone') return fail('look: did-not-run  no phone is attached to this computer. Use web-small or web-large');
    const device: WebDevice = o.device;
    if (!DEVICES[device]) return fail(`error bad_args: there is no device '${String(o.device)}'. Use web-small or web-large`);
    return trials.withApp<Answer>('look', o, async (running) => trials.browsers.use(running.url, contextOptions(device, { zone: await zoneFor(o), language: o.model.app.languages[0] ?? 'en', ...(o.dark ? { dark: true } : {}) }), async (context) => {
      const page = await context.newPage();
      const ears: Ears = listen(page, deps.paths.root);
      const state = await openAt(page, running, o);
      if (o.dark || o.large_text) await page.evaluate((l) => (window as unknown as { __mde: Switches }).__mde.look(l), { dark: Boolean(o.dark), largeText: Boolean(o.large_text) });
      const before = await idle(page);
      // the clock of the app stands still in a trial, and what stands in while something loads comes after 300 ms: without this the picture is empty
      if (before.idle) await page.evaluate((ms) => (window as unknown as { __mde: Switches }).__mde.clock?.advance(ms), STAND_IN_MS);
      const rest = before.idle ? await idle(page) : before;
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const shown = o.screen === GALLERY ? null : await front(page).catch(() => null); // no screen is in front of the gallery
      const measured = await page.evaluate(measureScreen, [rootIdOf(o.screen), MIN_TARGET] as const);
      const errors = [...new Set(ears.take())];
      trials.logs.add(o.task.id, 'console', errors);
      const at = (check: string, message: string) => problem(check, message, { screen: o.screen });
      const problems = [
        ...(shown && shown.screen !== o.screen ? [at('look', `the app shows ${shown.screen || 'no screen'}, not ${o.screen}`)] : []),
        ...(rest.idle ? [] : [at('look', `the screen never comes to rest: ${rest.waitingFor.join(', ')}`)]),
        ...(measured.blank ? [at('look', 'the screen is blank')] : []),
        ...measured.faults.map((f) => at('TC-17', f)), ...errors.map((e) => at('console', e)),
      ];

      let picture = null;
      let shot: string | null = null;
      if (!o.words_only) {
        const gallery = o.screen === GALLERY;
        if (o.full_page || gallery) await growToContent(page, rootIdOf(o.screen), DEVICES[device].width, gallery ? GALLERY_TALLEST : TALLEST);
        const shotOf = await page.screenshot({ type: 'png', caret: 'hide', animations: 'disabled', style: NOT_THE_APP });
        const raw = gallery ? await inColumns(shotOf) : shotOf;
        const side = deps.config.settings.pictures.max_side_px;
        const png = await sharp(raw).resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
        picture = { mime: 'image/png' as const, base64: png.toString('base64') };
        const who = o.appDir && [deps.paths.live, deps.paths.staging].includes(o.appDir) ? deps.state.build().app_version : o.task.id;
        const more = `${o.dark ? '-dark' : ''}${o.large_text ? '-large-text' : ''}${o.full_page ? '-full' : ''}`;
        const name = `${who}-${state.replace(/[^\w.-]/g, '_')}-${device}${more}.png`;
        await writeAtomic(join(deps.paths.shots, o.screen, name), png);
        shot = `shots/${o.screen}/${name}`;
        deps.state.emit('shot.taken', { path: shot, state, device }, { task: o.task.id, screen: o.screen });
      }
      // another screen in front means the element is not on the asked one, whatever carries its ID there
      const element = o.element === undefined ? undefined
        : shown && shown.screen !== o.screen ? null : await shootElement(page, rootIdOf(o.screen), o.element, deps.config.settings.pictures.max_side_px);
      const text = [
        `look: ${o.screen === GALLERY ? 'the gallery of parts' : `${o.screen}, state ${state}`}, ${device} (browser picture, not a phone)`,
        ...(shown && shown.screen !== o.screen ? [`the app shows ${shown.screen || 'no screen'} instead`] : []),
        `elements: ${measured.elements.map((e) => `${e.id}${e.kind ? ` ${e.kind}` : ''}${e.text ? ` "${e.text}"` : ''}`).join('; ') || 'none with a testID'}`,
        `measured: ${[...measured.faults, measured.blank ? 'blank' : 'not blank', ...(rest.idle ? [] : [`never at rest (${rest.waitingFor.join(', ')})`])].join('; ')}`,
        `console: ${errors.join(' | ') || 'none'}`,
        ...(element === undefined ? [] : [`element ${o.element}: ${element ? `${Math.round(element.width)} by ${Math.round(element.height)} at ${Math.round(element.x)}, ${Math.round(element.y)}` : 'not on the screen'}`]),
        'not shown in a browser: blur, haptics, native tabs, the real keyboard',
      ].join('\n');
      return { ok: true, picture, text, shot, problems, ...(element === undefined ? {} : { element }) };
    }), fail, o.appDir);
  };
}

/** A long screen scrolls in its own area, so a full-page shot misses it: the window grows to hold it. */
async function growToContent(page: Page, screen: string, width: number, tallest: number): Promise<void> {
  const more = await rootOf(page, screen).evaluate((root) => Math.max(0, ...[root, ...root.querySelectorAll('*')].map((e) => e.scrollHeight - e.clientHeight))).catch(() => 0);
  const height = page.viewportSize()?.height ?? 740;
  if (more > 0) await page.setViewportSize({ width, height: Math.min(tallest, height + more) });
  await idle(page);
}

/** A long picture as columns side by side. */
async function inColumns(png: Buffer): Promise<Buffer> {
  const { width, height } = await sharp(png).metadata();
  const count = Math.ceil(height / COLUMN);
  if (count < 2) return png;
  const gap = 12;
  const parts = await Promise.all(Array.from({ length: count }, async (_, i) => ({
    left: i * (width + gap), top: 0,
    input: await sharp(png).extract({ left: 0, top: i * COLUMN, width, height: Math.min(COLUMN, height - i * COLUMN) }).toBuffer(),
  })));
  return sharp({ create: { width: count * width + (count - 1) * gap, height: COLUMN, channels: 3, background: '#808080' } }).composite(parts).png().toBuffer();
}
