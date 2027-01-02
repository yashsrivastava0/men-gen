/** The checks made by code find the rows of a list and the lines that move sideways, in a real browser (clean run 5: two false faults on Menu). */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { findBrowser } from '../../src/core/browser.ts';
import { frontLocator, useFrontLookup } from '../../template/runtime/testing/front.ts';
import { pickIn } from '../../template/runtime/testing/stepper.ts';
import { nothingCutOff, targetsLargeEnough } from '../../template/runtime/testing/typed.ts';

// the app's own copy: a lookup is known only to the copy it was registered with
const { chromium } = createRequire(join(import.meta.dirname, '../../template/package.json'))('@playwright/test') as typeof import('playwright');
type Given = Parameters<typeof nothingCutOff>[0];
let browser: Browser;
beforeAll(async () => { await useFrontLookup(); browser = await chromium.launch({ executablePath: findBrowser(chromium.executablePath()) ?? undefined }); }, 60_000);
afterAll(async () => { await browser?.close(); });

async function phoneWith(html: string): Promise<{ page: Page; phone: Given }> {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  await page.setContent(`<body style="margin:0"><div data-testid="SCR-001">${html}</div><script>window.__mde = { screen: () => ({ screen: 'SCR-001' }) }</script></body>`);
  const idle = async () => undefined;
  return { page, phone: { page, idle, id: (id: string) => frontLocator(page, id, idle) } as unknown as Given };
}
const row = (id: string) => `<div role="button" data-testid="SCR-001.open:${id}" style="height:60px"><b data-testid="SCR-001.open:${id}.name" style="display:block;height:28px">${id}</b></div>`;

it('a named text in a row is not a row', async () => {
  const { page, phone } = await phoneWith(row('tea') + row('tea-with-milk') + '<div data-testid="SCR-001.opened">x</div>');
  expect(await phone.id('SCR-001.open:?').count()).toBe(2);
  expect(await phone.id('SCR-001.open:*').count()).toBe(2);
  expect(await phone.id('SCR-001.open:tea.name').innerText()).toBe('tea'); // asked for by its own name it is there
  await targetsLargeEnough(phone, ['SCR-001.open:?']);
  await page.close();
});

it('words in a line that is moved sideways are not cut off, others are', async () => {
  const wide = '<span data-testid="SCR-001.kind" style="display:inline-block;width:420px">Tea and chocolate</span>';
  const line = await phoneWith(`<div style="overflow-x:auto;white-space:nowrap;width:360px">${wide}${wide}</div>`);
  await nothingCutOff(line.phone);
  await line.page.close();
  const plain = await phoneWith(wide);
  await expect(nothingCutOff(plain.phone)).rejects.toThrow('leaves the screen sideways');
  await plain.page.close();
});

it('words typed into a group of choices touch the option that says them', async () => {
  const option = (value: string, text: string) => `<div role="radio" data-testid="SCR-001.size:${value}" onclick="document.title='${value}'"><div data-testid="SCR-001.size:${value}.words">${text}</div><div>+₹30</div></div>`;
  const { page, phone } = await phoneWith(`<div role="radiogroup" data-testid="SCR-001.size">${option('regular', 'Regular')}${option('xl', 'Extra large')}</div>`);
  await pickIn(phone, 'SCR-001.size', 'Extra large');
  expect(await page.title()).toBe('xl');
  await pickIn(phone, 'SCR-001.size', 'regular');
  expect(await page.title()).toBe('regular');
  await expect(pickIn(phone, 'SCR-001.size', 'Small')).rejects.toThrow('SCR-001.size offers Regular, Extra large, and not "Small"');
  await page.close();
});
