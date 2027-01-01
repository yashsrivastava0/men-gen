/** The icon and splash made from the owner's own logo (M12): fitted whole, never cropped, on the app's light ground. */
import sharp from 'sharp';
import type { AppModel } from '../../contracts/index.ts';
import { rgb } from './contrast.ts';

const SIZE = 1024;

export async function brandFromLogo(model: AppModel, logo: Uint8Array): Promise<Map<string, Uint8Array>> {
  const role = ['ground', 'background', 'paper', 'base'].find((name) => Object.hasOwn(model.look.colours, name));
  const [r, g, b] = (role ? rgb(model.look.colours[role]!.light) : null) ?? [255, 255, 255];
  const on = async (side: number): Promise<Uint8Array> => {
    // an SVG logo is drawn at the size it is shown, not enlarged from its own small size
    const fitted = await sharp(logo, { density: 300 }).resize(side, side, { fit: 'inside' }).png().toBuffer();
    return new Uint8Array(await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: { r, g, b } } })
      .composite([{ input: fitted, gravity: 'centre' }]).flatten({ background: { r, g, b } }).removeAlpha().png().toBuffer());
  };
  return new Map([
    ['shared/generated/brand/icon.png', await on(Math.round(SIZE * 0.72))],
    ['shared/generated/brand/splash.png', await on(Math.round(SIZE * 0.46))],
  ]);
}
