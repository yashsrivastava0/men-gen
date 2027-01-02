/** What `look` measures, on small pages made for it, in a real browser: what scrolls away is no fault, what lies on top of something is. */
import { chromium, type Browser } from 'playwright';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { findBrowser } from '../../../src/core/index.ts';
import { measureScreen } from '../../../src/trial/measure.ts';

let browser: Browser;
beforeAll(async () => { browser = await chromium.launch({ executablePath: findBrowser(chromium.executablePath()) ?? undefined }); }, 30_000);
afterAll(async () => { await browser?.close(); });

const rows = Array.from({ length: 12 }, (_, i) => `<button data-testid="S.row:${i}" style="display:block;width:100%;height:80px;flex:none">Row ${i}</button>`).join('');
const faultsOf = async (inside: string): Promise<string[]> => {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  await page.setContent(`<body style="margin:0;color:#000;background:#fff"><div data-testid="S" style="position:relative;height:740px;display:flex;flex-direction:column">${inside}</div></body>`);
  const { faults } = await page.evaluate(measureScreen, ['S', 44] as const);
  await page.close();
  return faults.filter((f) => / overlaps | is covered by /.test(f));
};
const list = (more = '') => `<div style="flex:1;min-height:0;overflow-y:auto">${rows}${more}</div>`;

it('a list cut off by the bar under it, or passing under a floating bar, is right', async () => {
  expect(await faultsOf(`${list()}<div style="height:100px;background:#fff"><p data-testid="S.total">The total of it all</p></div>`)).toEqual([]);
  const floating = '<div style="position:absolute;left:16px;right:16px;bottom:16px;height:64px;background:#ddd"><button data-testid="S.go" style="width:100%;height:64px">Go</button></div>';
  expect(await faultsOf(`${list('<div style="height:120px"></div>')}${floating}`)).toEqual([]);
});

it('two words on each other, and a button under something that never moves away, are faults', async () => {
  expect(await faultsOf('<p data-testid="S.a" style="position:absolute;top:40px;left:20px">First words</p><p data-testid="S.b" style="position:absolute;top:44px;left:30px">Second words</p>')).toEqual(['S.a overlaps S.b']);
  const note = '<div data-testid="S.note" style="position:absolute;top:0;left:0;right:0;height:200px;background:#eee">Closed today</div>';
  expect(await faultsOf(`<button data-testid="S.add" style="height:60px">Add</button>${note}`)).toContain('S.add is covered by S.note');
});
