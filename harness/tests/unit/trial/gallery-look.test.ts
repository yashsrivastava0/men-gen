/** `look` at the gallery of parts (screen "__kit"): a page of the app that is no screen of the book. Real browser, small app. */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, test } from 'vitest';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { fixture } from './fixture.ts';

const GALLERY = `views.gallery = () => '<div data-testid="kit_gallery"><div data-testid="kit.Button"><div data-testid="kit.Button:normal"><button style="width:120px;height:48px">Buy</button></div></div><div data-testid="kit.Card" style="height:2000px">A card</div></div>';
if (location.pathname === '/__kit') go('gallery'); else go('home');`;

test('the gallery is opened at /__kit, with no starting state and no check of the screen in front', { timeout: 50_000 }, async () => {
  const f = await fixture();
  const page = await readFile(join(f.app, 'page.html'), 'utf8');
  await f.put(join(f.app, 'page.html'), page.replace("go('home');", GALLERY));
  try {
    const at = { task: f.task, model: f.model, testsDir: f.tests, screen: '__kit', device: 'web-small' as const };
    const seen = await f.trials.look(at);
    expect(seen.text).toMatch(/^look: the gallery of parts, web-small/);
    expect(seen.text).toContain('kit.Button:normal');
    expect(seen.text).not.toContain('shows no screen');
    expect(seen.problems.map((p) => p.message)).toEqual([]);
    expect(seen.shot).toMatch(/^shots\/__kit\/.*-gallery-web-small\.png$/);
    expect(existsSync(join(f.paths.root, seen.shot!))).toBe(true);
    // the whole gallery, as columns side by side
    const { width, height } = await sharp(join(f.paths.root, seen.shot!)).metadata();
    expect(width / height).toBeCloseTo((360 * 2 + 12) / 1500, 1);
    const one = await f.trials.look({ ...at, element: 'kit.Button', dark: true });
    expect(one.element).toMatchObject({ height: 48 });
    expect((await f.trials.look({ ...at, state: 'typical', full_page: true })).ok).toBe(true);
    // the id the template really puts on the page
    expect(await readFile(join(HARNESS_ROOT, 'template/runtime/shell/pages.tsx'), 'utf8')).toContain('testID="kit_gallery"');
  } finally {
    await f.trials.closeAll();
  }
});

test("the harness's own Demo button is in no picture: the same screen with and without it looks the same", { timeout: 50_000 }, async () => {
  const f = await fixture();
  const page = await readFile(join(f.app, 'page.html'), 'utf8');
  const shot = async (html: string) => {
    await f.put(join(f.app, 'page.html'), html);
    const seen = await f.trials.look({ task: f.task, model: f.model, testsDir: f.tests, screen: '__kit', device: 'web-small' });
    await f.trials.closeAll();
    return seen.picture!.base64;
  };
  const plain = page.replace("go('home');", GALLERY);
  const button = '<button data-testid="demo.open" style="position:fixed;top:60px;right:8px;width:70px;height:44px">Demo</button></body>';
  expect(plain).toContain('</body>');
  const without = await shot(plain);
  expect(await shot(plain.replace('</body>', button))).toBe(without);
  expect(await shot(plain.replace('</body>', button.replace('demo.open', 'other')))).not.toBe(without);
});
