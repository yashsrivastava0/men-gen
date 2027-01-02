/**
 * The icon and splash from the look: one large sign of the app's subject (`look.app_icon`) on the main colour with the
 * pattern of the top, the same face the pages have. Without `app_icon` the mark of the name's initials stays (brand.ts).
 */
import sharp from 'sharp';
import type { AppModel } from '../../contracts/index.ts';
import { signShapes } from '../../core/index.ts';
import { rgb } from './contrast.ts';

const SIZE = 1024;
type Pattern = NonNullable<NonNullable<AppModel['look']['top']>['pattern']>;

/** One tile of each pattern, drawn in the letters' colour. */
const TILES: Record<Exclude<Pattern, 'none' | 'rays'>, [side: number, shapes: string]> = {
  checks: [128, '<rect width="64" height="128" opacity=".6"/><rect width="128" height="64" opacity=".6"/>'],
  stripes: [128, '<rect width="64" height="128"/>'],
  tiles: [128, '<path d="M64 8 120 64 64 120 8 64Z"/>'],
  dots: [96, '<circle cx="48" cy="48" r="14"/>'],
  grid: [128, '<path d="M0 0H128V5H5V128H0Z"/>'],
  waves: [128, '<path d="M0 64C32 24 32 24 64 64S96 104 128 64V80C96 120 96 120 64 80S32 40 0 80Z"/>'],
};
const RAYS = Array.from({ length: 12 }, (_, i) => `<path d="M512 512 420 -400H604Z" transform="rotate(${i * 30} 512 512)"/>`).join('');

const made = new Map<string, Promise<Map<string, Uint8Array>>>();

export function brandFromSign(model: AppModel): Promise<Map<string, Uint8Array>> | null {
  const { app_icon: name, colours, top } = model.look;
  const shapes = name ? signShapes(name) : null;
  if (!shapes) return null;
  const colour = (roles: string[], otherwise: string): string => roles.map((role) => (Object.hasOwn(colours, role) && rgb(colours[role]!.light) ? colours[role]!.light : null)).find(Boolean) ?? otherwise;
  const main = colour(['main', 'primary', 'accent'], '#282828');
  const onMain = colour(['on_main', 'text_on_main', 'letters_on_main'], '#FFFFFF');
  const ground = colour(['ground', 'background', 'paper', 'base'], '#FFFFFF');
  const face = svg(shapes, { main, onMain, pattern: top?.style === 'band' ? top.pattern ?? 'none' : 'none', strength: top?.strength ?? 0.12 });
  const key = `${face}${ground}`;
  if (!made.has(key)) made.set(key, draw(face, ground));
  return made.get(key)!;
}

function svg(shapes: string[], o: { main: string; onMain: string; pattern: Pattern; strength: number }): string {
  const tile = o.pattern === 'none' || o.pattern === 'rays' ? null : TILES[o.pattern];
  const sign = shapes.join('');
  // the sign fills 58 in 100 of the field, so that a phone that cuts a circle out of it leaves it whole
  const size = SIZE * 0.58, at = (SIZE - size) / 2, place = (down: number) => `translate(${at} ${at + down}) scale(${size / 24})`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><defs>`
    + `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>`
    + (tile ? `<pattern id="p" width="${tile[0]}" height="${tile[0]}" patternUnits="userSpaceOnUse"><g fill="${o.onMain}">${tile[1]}</g></pattern>` : '')
    + `</defs><rect width="${SIZE}" height="${SIZE}" fill="${o.main}"/>`
    + (tile ? `<rect width="${SIZE}" height="${SIZE}" fill="url(#p)" opacity="${o.strength}"/>` : o.pattern === 'rays' ? `<g fill="${o.onMain}" opacity="${o.strength}">${RAYS}</g>` : '')
    + `<rect width="${SIZE}" height="${SIZE}" fill="url(#g)"/>`
    + `<g transform="${place(SIZE * 0.014)}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${sign}</g>`
    + `<g transform="${place(0)}" fill="${o.onMain}" fill-opacity=".26" stroke="${o.onMain}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${sign}</g></svg>`;
}

async function draw(face: string, ground: string): Promise<Map<string, Uint8Array>> {
  const icon = await sharp(Buffer.from(face)).removeAlpha().png().toBuffer();
  const side = Math.round(SIZE * 0.36);
  const round = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><rect width="${side}" height="${side}" rx="${side * 0.235}"/></svg>`);
  const badge = await sharp(icon).resize(side, side).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer();
  const splash = await sharp({ create: { width: SIZE, height: SIZE, channels: 3, background: ground } }).composite([{ input: badge, gravity: 'centre' }]).removeAlpha().png().toBuffer();
  return new Map([['shared/generated/brand/icon.png', new Uint8Array(icon)], ['shared/generated/brand/splash.png', new Uint8Array(splash)]]);
}
