/** One element of a screen for `look`: its box and a picture of only it (design 8.5: a wish about what was pointed at). */
import sharp from 'sharp';
import type { Page } from 'playwright';
import { rootOf } from './drive.ts';
import type { ElementShot } from './types.ts';

/** The Demo button of a preview is the harness's own: with it a picture of the preview never equals one of a test run, and every look "changed". */
export const NOT_THE_APP = '[data-testid="demo.open"] { visibility: hidden !important; }';

/**
 * null: no visible element carries the test ID. The one inside the screen wins; else one outside every screen (bar, sheet,
 * message). Call it after the picture of the screen: taking the picture of one element may scroll to it.
 */
export async function shootElement(page: Page, screen: string, id: string, maxSide: number): Promise<ElementShot | null> {
  const quoted = `[data-testid="${id.replace(/["\\]/g, '\\$&')}"]:visible`;
  const root = rootOf(page, screen);
  const inside = id === screen ? root : root.locator(quoted).last();
  const found = (await inside.count()) ? inside : page.locator(quoted).last();
  const box = (await found.count()) ? await found.boundingBox() : null;
  if (!box || box.width < 1 || box.height < 1) return null;
  const raw = await found.screenshot({ type: 'png', caret: 'hide', animations: 'disabled', style: NOT_THE_APP });
  const png = await sharp(raw).resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  return { x: box.x, y: box.y, width: box.width, height: box.height, picture: png.toString('base64') };
}
