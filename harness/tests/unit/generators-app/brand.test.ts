/** The icon and splash (M12): a mark of the name's initials, or the owner's logo where one is given. */
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { brandFiles } from '../../../src/generators/app/brand.ts';
import { signName, signShapes } from '../../../src/core/index.ts';
import { createGenerators } from '../../../src/generators/index.ts';
import { small } from './model.ts';

const named = (name: string) => {
  const app = small();
  app.app.name = name;
  return app;
};
const iconOf = (name: string) => brandFiles(named(name)).get('shared/generated/brand/icon.png') as Uint8Array;
const pixels = (png: Uint8Array) => sharp(png).raw().toBuffer({ resolveWithObject: true });
const pixel = (data: Buffer, x: number, y: number) => [...data.subarray((y * 1024 + x) * 3, (y * 1024 + x) * 3 + 3)];

/** The first and last column that holds a pixel of the letters' colour, in the band where letters stand. */
async function lettersFrom(name: string): Promise<[number, number]> {
  const app = named(name);
  app.look.colours.main = { light: '#000000', dark: '#000000', used_for: '' };
  app.look.colours.text_on_main = { light: '#FFFFFF', dark: '#FFFFFF', used_for: '' };
  const { data } = await pixels(brandFiles(app).get('shared/generated/brand/icon.png') as Uint8Array);
  const columns: number[] = [];
  for (let x = 0; x < 1024; x += 1) for (let y = 380; y < 640; y += 4) if (pixel(data, x, y)[0]! > 250) { columns.push(x); break; }
  return [columns[0]!, columns.at(-1)!];
}

describe('the drawn mark', () => {
  it('takes two initials from two words, side by side, and one from one', async () => {
    const [oneFrom, oneTo] = await lettersFrom('Ledger');
    const [twoFrom, twoTo] = await lettersFrom('Ledger Lane');
    expect(twoTo - twoFrom).toBeGreaterThan((oneTo - oneFrom) * 1.5);
    // both stay whole inside the part a phone does not round away
    expect(twoFrom).toBeGreaterThan(150);
    expect(twoTo).toBeLessThan(874);
  });

  it('gives two names with the same first letter different faces, and one name the same bytes', () => {
    expect(Buffer.from(iconOf('Gym')).equals(Buffer.from(iconOf('Garden')))).toBe(false);
    expect(Buffer.from(iconOf('Gym')).equals(Buffer.from(iconOf('Gym')))).toBe(true);
  });

  it('draws something for a name with no letter it keeps', async () => {
    const { info } = await pixels(iconOf('Кофе'));
    expect([info.width, info.height, info.channels]).toEqual([1024, 1024, 3]);
  });
});

describe('the sign the look chose', () => {
  it('stands on the main colour and in the middle of the splash, and the app verifies', async () => {
    const appDir = await mkdtemp(join(tmpdir(), 'brand-sign-'));
    const app = small();
    app.look.colours.main = { light: '#1F5A3D', dark: '#1F5A3D', used_for: '' };
    app.look.colours.on_main = { light: '#FFF8E7', dark: '#FFF8E7', used_for: '' };
    app.look.colours.ground = { light: '#F0F0F0', dark: '#101010', used_for: '' };
    app.look.app_icon = 'coffee';
    const generators = createGenerators();
    await generators.generate(app, appDir);
    const read = async (name: string) => (await pixels(await readFile(join(appDir, 'shared/generated/brand', `${name}.png`)))).data;
    const [icon, splash] = [await read('icon'), await read('splash')];
    expect(pixel(splash, 4, 4)).toEqual([240, 240, 240]);
    expect(pixel(icon, 20, 1000)[1]).toBeGreaterThan(pixel(icon, 20, 1000)[0]!); // green to the edge
    const light = (data: Buffer, from: number, to: number) => { let n = 0; for (let y = from; y < to; y += 4) for (let x = from; x < to; x += 4) if (pixel(data, x, y)[0]! > 245) n += 1; return n; };
    expect(light(icon, 210, 814)).toBeGreaterThan(1000);
    expect(light(icon, 0, 200)).toBe(0);
    expect(await generators.verify(app, appDir)).toEqual({ same: true, different: [] });
  });
  it('knows the names of the library as people write them', () => {
    expect([signName('BookOpen'), signName('cup soda'), signName('key_round')]).toEqual(['book-open', 'cup-soda', 'key-round']);
    expect(signShapes('coffee')).toHaveLength(4);
    expect(signShapes('no-such-thing')).toBeNull();
    expect(signShapes('../index')).toBeNull();
  });
});

describe('the owner\'s logo', () => {
  it('takes the place of the mark, whole and in the middle of the light ground, and the app still verifies', async () => {
    const root = await mkdtemp(join(tmpdir(), 'brand-'));
    const appDir = join(root, 'app');
    await mkdir(join(root, 'inputs'), { recursive: true });
    const logo = await sharp({ create: { width: 200, height: 100, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 1 } } }).png().toBuffer();
    await writeFile(join(root, 'inputs', 'logo.png'), logo);
    const app = small();
    app.look.colours.ground = { light: '#F0F0F0', dark: '#101010', used_for: '' };
    app.assets.ast_logo = { file: 'logo.png', kind: 'logo', title: 'Logo', source: 'owner', licence: 'own work', may_ship: 'yes', sha256: createHash('sha256').update(logo).digest('hex') };
    const generators = createGenerators();
    await generators.generate(app, appDir);
    for (const [name, wide] of [['icon', 737], ['splash', 471]] as const) {
      const { data, info } = await pixels(await readFile(join(appDir, 'shared/generated/brand', `${name}.png`)));
      expect([info.width, info.height, info.channels]).toEqual([1024, 1024, 3]);
      expect(pixel(data, 512, 512)).toEqual([255, 0, 0]);
      expect(pixel(data, 4, 4)).toEqual([240, 240, 240]);
      // as wide as its place, twice as wide as high: never cropped
      expect(pixel(data, 512 - Math.floor(wide / 2) + 3, 512)).toEqual([255, 0, 0]);
      expect(pixel(data, 512, 512 - Math.floor(wide / 4) - 4)).toEqual([240, 240, 240]);
    }
    expect(await generators.verify(app, appDir)).toEqual({ same: true, different: [] });
  });
});
