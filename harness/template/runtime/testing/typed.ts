/**
 * The functions the generated typed checks call (design 7.5, 7.13). Each one throws with what is wrong and where.
 * An ID that ends in `:*` means every repeated item of that part, one that ends in `:?` also the part itself.
 */
import { expect, type Locator } from '@playwright/test';
import type { CallLogRow } from '../contract';
import type { Phone } from './phone';
import type { World } from './world';

const SMALL = { width: 360, height: 740 };

/** TC-02: each named part is there, seen, and holds something; the others are not there. */
export async function everyPartDrawn(phone: Phone, ids: string[], notThere: string[] = []): Promise<void> {
  await phone.idle();
  for (const id of ids) {
    const part = phone.id(id).first();
    await expect(part, `${id} should be drawn`).toBeVisible();
    const empty = await part.evaluate((el) => {
      const field = el as HTMLInputElement;
      const holds = 'img, svg, canvas, video, input, textarea';
      return !(el.textContent ?? '').trim() && !field.value && !field.placeholder && !el.matches(holds) && !el.querySelector(holds) && !el.getAttribute('aria-label')
        && getComputedStyle(el).backgroundImage === 'none';
    });
    expect(empty, `${id} is drawn but empty`).toBe(false);
  }
  for (const id of notThere) await expect(phone.id(id), `${id} should not be there in this state`).toHaveCount(0);
}

/** Empty when the element at this one's centre is itself; else what is wrong. Runs in the page. */
const coveredBy = (el: Element): string => {
  const box = el.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return 'it lies outside the screen';
  const top = document.elementFromPoint(x, y);
  if (top && (el.contains(top) || top.contains(el))) return '';
  return `${top?.getAttribute('data-testid') ?? top?.tagName ?? 'nothing'} lies over it`;
};

/** TC-04, 7.13 "covered": the element at the button's centre is the button, also after scrolling. */
export async function buttonsReachable(phone: Phone, ids: string[]): Promise<void> {
  await phone.idle();
  for (const id of ids) {
    const button = phone.id(id).first();
    await button.scrollIntoViewIfNeeded();
    expect(await button.evaluate(coveredBy), `${id} cannot be touched`).toBe('');
  }
}

/** About the height of a phone's keyboard. The browser has none, so this much is taken from the page. */
const KEYBOARD = 320;

/** TC-20: with the keyboard open every field can be brought into sight, and the buttons that send it stay in reach. */
export async function inReachWithKeyboard(phone: Phone, fields: string[], buttons: string[]): Promise<void> {
  await phone.idle();
  const before = phone.page.viewportSize() ?? SMALL;
  await phone.page.setViewportSize({ width: before.width, height: before.height - KEYBOARD });
  try {
    await phone.idle();
    for (const id of fields) {
      const one = phone.id(id).first();
      if (!(await one.count()) || !(await one.isVisible())) continue; // shows only after a step of its own
      const typedInto = one.locator('input, textarea');
      const field = (await typedInto.count()) ? typedInto.first() : one;
      await field.focus().catch(() => undefined);
      await field.scrollIntoViewIfNeeded();
      expect(await field.evaluate(coveredBy), `${id} is hidden when the keyboard is open`).toBe('');
    }
    const here: string[] = [];
    for (const id of buttons) if ((await phone.id(id).count()) > 0) here.push(id);
    await buttonsReachable(phone, here);
  } finally {
    await phone.page.setViewportSize(before);
  }
}

/** 7.13 "sideways scroll": the page is not wider than the screen. */
export async function noSidewaysScroll(phone: Phone): Promise<void> {
  await phone.idle();
  const wide = await phone.page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
  expect(wide.page, `the page is ${wide.page} wide on a screen of ${wide.screen}`).toBeLessThanOrEqual(wide.screen + 1);
}

/** 7.13 "cut text": no text is wider or taller than its box, and none leaves the screen sideways, except in a line that is moved sideways by hand. */
export async function nothingCutOff(phone: Phone): Promise<void> {
  await phone.idle();
  const cut = await phone.page.evaluate(() => {
    const faults: string[] = [];
    const screen = window.__mde!.screen().screen;
    const root = [...document.querySelectorAll(`[data-testid="${screen}"]`)].filter((el) => el.getClientRects().length > 0).pop() ?? document.body;
    const inLine = (el: Element | null): boolean => {
      for (let at = el; at && at !== root; at = at.parentElement) if (/auto|scroll/.test(getComputedStyle(at).overflowX) && at.scrollWidth > at.clientWidth + 1) return true;
      return false;
    };
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].some((node) => node.nodeType === 3 && (node.textContent ?? '').trim() !== '');
      if (!own || el.getClientRects().length === 0 || el.closest('[aria-hidden="true"]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden') continue;
      const name = el.closest('[data-testid]')?.getAttribute('data-testid') ?? 'a text without ID';
      const words = (el.textContent ?? '').trim().slice(0, 40);
      const box = el.getBoundingClientRect();
      const hides = style.overflow !== 'visible' || style.overflowX !== 'visible';
      if (hides && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) faults.push(`${name}: "${words}" is wider than its box`);
      if (hides && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0 && !/auto|scroll/.test(style.overflowY)) faults.push(`${name}: "${words}" is taller than its box`);
      if ((box.right > innerWidth + 1 || box.left < -1) && !inLine(el)) faults.push(`${name}: "${words}" leaves the screen sideways`);
    }
    return faults;
  });
  expect(cut, 'texts that are cut off').toEqual([]);
}

/** Runs the same measuring at 360 wide and with the text at 200 %. The phone is put back afterwards. */
export async function atSmallAndLargeText(phone: Phone, measure: (phone: Phone) => Promise<void>): Promise<void> {
  const before = phone.page.viewportSize();
  await phone.page.setViewportSize(SMALL);
  await measure(phone);
  try {
    await phone.look({ largeText: true });
    await measure(phone);
  } finally {
    await phone.look({ largeText: false });
    if (before) await phone.page.setViewportSize(before);
  }
}

/**
 * TC-18: runs the measuring with the phone set to dark, both ways a screen can hear of it: the phone's own setting and
 * the app's switch (a starting state may have set that one to light). The phone is put back afterwards.
 */
export async function inDarkMode(phone: Phone, measure: (phone: Phone) => Promise<void>): Promise<void> {
  const set = async (dark: boolean) => {
    await phone.page.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
    await phone.page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await phone.look({ dark });
  };
  try {
    await set(true);
    await measure(phone);
  } finally {
    await set(false);
  }
}

/** The screen in front and every word drawn on the page; what only a screen reader hears is left out. */
const wordsSeen = (phone: Phone): Promise<string[]> => phone.page.evaluate(() => {
  const seen = [JSON.stringify(window.__mde!.screen())];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const words = (node.textContent ?? '').trim();
    const el = node.parentElement;
    if (!words || !el || el.closest('[aria-hidden="true"], [inert]') || el.getClientRects().length === 0) continue;
    if (el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) seen.push(words);
  }
  return seen;
});

/** TC-19: with the permission refused the screen still opens. */
export async function standsRefused(phone: Phone): Promise<void> {
  await phone.idle();
  await expect(phone.page.locator('[data-testid$=".broken"]'), 'the screen breaks when the permission is refused').toHaveCount(0);
  await noBrokenText(phone);
}

/**
 * TC-19: a touch that asks for a refused permission is met with something: words, another screen, or another way to do it
 * (the choice of a file, another window). `granted` opens the same screen with the permission given: a screen that already
 * said when it opened that it may not, need not say it again.
 */
export async function refusalIsAnswered(phone: Phone, button: string, ability: string, granted: () => Promise<Phone>): Promise<void> {
  await phone.idle();
  const one = phone.id(button).first();
  if (!(await one.isVisible()) || !(await one.isEnabled())) return;
  const asks = () => phone.page.evaluate((name) => window.__mde!.consulted()[name] ?? 0, ability);
  const [asked, before] = [await asks(), await wordsSeen(phone)];
  let anotherWay = false;
  const took = () => { anotherWay = true; };
  phone.page.on('filechooser', took);
  phone.page.on('popup', took);
  await one.click();
  await phone.idle();
  const yes = phone.page.locator('[data-testid$=".yes"]').first(); // the app's own question before the phone's
  if (await yes.isVisible()) {
    await yes.click();
    await phone.idle();
  }
  if ((await asks()) === asked || anotherWay) return; // this touch needs no permission, or goes on another way
  const changed = await expect.poll(async () => (await wordsSeen(phone)).join('\n'), { timeout: 2_000 }).not.toBe(before.join('\n'))
    .then(() => true, () => false);
  if (changed || anotherWay) return;
  const free = await wordsSeen(await granted());
  const saidAtOpening = before.slice(1).some((words) => !free.includes(words));
  expect(saidAtOpening, `${button} asks for ${ability}, it is refused, and nothing on the screen says so or offers another way`).toBe(true);
}

/** 7.13 "small target": at least `least` points on both sides. */
export async function targetsLargeEnough(phone: Phone, ids: string[], least = 44): Promise<void> {
  await phone.idle();
  for (const id of ids) {
    for (const one of await phone.id(id).all()) {
      const box = await one.boundingBox();
      expect(box, `${id} has no size`).not.toBeNull();
      expect(Math.min(box!.width, box!.height) + 0.5, `${id} is ${Math.round(box!.width)} by ${Math.round(box!.height)}`).toBeGreaterThanOrEqual(least);
    }
  }
}

/** 7.13 "contrast": 4.5 to 1, and 3 for large letters. Texts over a picture or a gradient cannot be measured: they are returned. */
export async function enoughContrast(phone: Phone, least = 4.5, leastLarge = 3): Promise<{ notMeasured: string[] }> {
  await phone.idle();
  const seen = await phone.page.evaluate(([normal, large]) => {
    const faults: string[] = [];
    const notMeasured: string[] = [];
    const read = (text: string) => {
      const n = (text.match(/[\d.]+/g) ?? []).map(Number);
      return { r: n[0] ?? 0, g: n[1] ?? 0, b: n[2] ?? 0, a: n[3] ?? 1 };
    };
    const light = (c: { r: number; g: number; b: number }) => {
      const f = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const screen = window.__mde!.screen().screen;
    const root = [...document.querySelectorAll(`[data-testid="${screen}"]`)].filter((el) => el.getClientRects().length > 0).pop() ?? document.body;
    for (const el of root.querySelectorAll<HTMLElement>('*')) {
      const own = [...el.childNodes].some((node) => node.nodeType === 3 && (node.textContent ?? '').trim() !== '');
      if (!own || el.getClientRects().length === 0) continue;
      // nobody sees it: the small copy of a large title waits at opacity 0 until the page is moved
      let there = 1;
      for (let at: Element | null = el; at; at = at.parentElement) there *= Number(getComputedStyle(at).opacity);
      if (there < 0.05) continue;
      const style = getComputedStyle(el);
      const name = `${el.closest('[data-testid]')?.getAttribute('data-testid') ?? 'no ID'}: "${(el.textContent ?? '').trim().slice(0, 30)}"`;
      let behind: { r: number; g: number; b: number; a: number } | null = null;
      for (let at: Element | null = el; at && !behind; at = at.parentElement) {
        const back = getComputedStyle(at);
        const colour = read(back.backgroundColor);
        if (back.backgroundImage !== 'none' || (colour.a > 0 && colour.a < 1)) break;
        if (colour.a === 1) behind = colour;
      }
      const letters = read(style.color);
      if (!behind || letters.a < 1) { notMeasured.push(name); continue; }
      const [a, b] = [light(letters), light(behind)];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const size = parseFloat(style.fontSize);
      const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (isLarge ? large : normal)) faults.push(`${name} has ${ratio.toFixed(2)} to 1`);
    }
    return { faults, notMeasured };
  }, [least, leastLarge] as const);
  expect(seen.faults, 'texts with too little contrast').toEqual([]);
  return { notMeasured: seen.notMeasured };
}

/** Every button and field has a name a screen reader can say. */
export async function everyPartNamed(phone: Phone, ids: string[]): Promise<void> {
  await phone.idle();
  for (const id of ids) for (const one of await phone.id(id).all()) await expect(one, `${id} has no name for a screen reader`).toHaveAccessibleName(/\S/);
}

/** TC-16: no shown text holds a left-over of the code. */
export async function noBrokenText(phone: Phone, typedByPeople: string[] = []): Promise<void> {
  await phone.idle();
  let text = await phone.page.evaluate(() => document.body.innerText);
  for (const own of typedByPeople) text = text.split(own).join('');
  expect(text.match(/\{\w*\}|\bundefined\b|\bnull\b|\bNaN\b|Invalid Date/g) ?? [], 'left-overs of the code in shown text').toEqual([]);
}

/** Both touches in the same moment, before the app can draw again. */
const twoTaps = (button: Locator) => button.evaluate((el) => { (el as HTMLElement).click(); (el as HTMLElement).click(); });

/** The sentence of a button's end; for a row button it carries the row too: `SCR-006.done.answer_lost:task-1`. */
const endOf = (button: string, end: string): string => `${button.split(':')[0]}.${end}${button.includes(':') ? ':?' : ''}`;

/** TC-06: two fast taps send one call. */
export async function twoTapsSendOnce(world: World, phone: Phone, button: string, call: string): Promise<void> {
  const user = phone.user ?? undefined;
  const before = (await world.calls(call, user)).length;
  await phone.idle();
  await twoTaps(phone.id(button).first());
  await phone.idle();
  expect((await world.calls(call, user)).length - before, `two fast taps on ${button} should send ${call} once`).toBe(1);
}

/** TC-08: the answer is lost: the words are there, nothing is sent again by itself, the next try carries the same mark. */
export async function lostAnswerIsSafe(world: World, phone: Phone, button: string, call: string, keyField = ''): Promise<void> {
  const user = phone.user ?? undefined;
  const before = (await world.calls(call, user)).length;
  await world.fail(call, '', 1);
  await phone.id(button).first().click();
  await expect(phone.id(endOf(button, 'answer_lost')).first(), 'the words for a lost answer').toBeVisible();
  await world.clock.advance(30_000);
  const once: CallLogRow[] = (await world.calls(call, user)).slice(before);
  expect(once.length, `${call} was sent again by itself`).toBe(1);
  await phone.id(button).first().click();
  const both = (await world.calls(call, user)).slice(before);
  expect(both.length, 'the second touch should send again').toBe(2);
  if (keyField) expect(both[1]!.values[keyField], `the second try should carry the same ${keyField}`).toBe(both[0]!.values[keyField]);
}

/**
 * TC-11 (design 7.5): with no internet the button is grey with the book's words (`not_N`), or says so when it is touched
 * (`no_internet`); either way nothing is sent, also not later.
 */
export async function noInternetSendsNothing(world: World, phone: Phone, button: string, call: string, grey = ''): Promise<void> {
  const user = phone.user ?? undefined;
  const before = (await world.calls(call, user)).length;
  await phone.internet('off');
  await phone.id(button).first().click({ force: true });
  const said = phone.id(endOf(button, 'no_internet'));
  const words = grey ? said.or(phone.id(endOf(button, grey))) : said;
  await expect(words.first(), 'the words for no internet').toBeVisible();
  await phone.internet('on');
  await world.clock.advance(15_000);
  expect((await world.calls(call, user)).length, `${call} was sent although there was no internet`).toBe(before);
}

/** TC-12: opening a screen sends no writing call. */
export async function openingWritesNothing(world: World, phone: Phone, writing: string[], open: () => Promise<void>): Promise<void> {
  const user = phone.user ?? undefined;
  const count = async () => (await world.allCalls(undefined, user)).filter((row) => writing.includes(row.call)).length;
  const before = await count();
  await open();
  expect(await count(), 'opening the screen sent a writing call').toBe(before);
}
