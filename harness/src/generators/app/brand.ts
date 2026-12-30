/**
 * The app's icon and splash picture: the first letter of its name in the look's colours (design 2.12, "No icon").
 * The letter is drawn from strokes kept here and packed as PNG with Node's own zlib: a font of the machine would give
 * other bytes on another computer.
 */
import { deflateSync } from 'node:zlib';
import type { AppModel } from '../../contracts/index.ts';
import { rgb } from './contrast.ts';

type Colour = [number, number, number];
type Point = [number, number];

/** Strokes on a grid 4 wide and 6 high; each inner list is one line through its points. */
const LETTERS: Record<string, string> = {
  A: '06 20 46|14 34', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '41 30 10 01 05 16 36 45', D: '00 06 26 44 42 20 00', E: '40 00 06 46|03 33',
  F: '40 00 06|03 33', G: '41 30 10 01 05 16 36 45 43 23', H: '00 06|40 46|03 43', I: '20 26|10 30|16 36', J: '40 45 36 16 05', K: '00 06|40 03 46',
  L: '00 06 46', M: '06 00 23 40 46', N: '06 00 46 40', O: '10 30 41 45 36 16 05 01 10', P: '06 00 30 41 42 33 03', Q: '10 30 41 45 36 16 05 01 10|24 46',
  R: '06 00 30 41 42 33 03|23 46', S: '41 30 10 01 02 13 33 44 45 36 16 05', T: '00 40|20 26', U: '00 05 16 36 45 40', V: '00 26 40', W: '00 16 22 36 40',
  X: '00 46|40 06', Y: '00 23 40|23 26', Z: '00 40 06 46', 0: '10 30 41 45 36 16 05 01 10', 1: '11 20 26|16 36', 2: '01 10 30 41 42 06 46',
  3: '00 40 23 33 44 45 36 16 05', 4: '36 30 04 44', 5: '40 00 03 33 44 45 36 06', 6: '30 10 01 05 16 36 45 44 33 03', 7: '00 40 16', 8: '10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33', 9: '43 13 02 01 10 30 41 45 36 16',
};
/** For a name that starts with a letter not kept here: an open square, which says nothing wrong. */
const NO_LETTER = '01 41 45 05 01';

export function brandFiles(model: AppModel): Map<string, Uint8Array> {
  const colour = (roles: string[], otherwise: Colour): Colour => {
    for (const role of roles) {
      const found = Object.hasOwn(model.look.colours, role) ? rgb(model.look.colours[role]!.light) : null;
      if (found) return found;
    }
    return otherwise;
  };
  const main = colour(['main', 'primary', 'accent', 'text'], [40, 40, 40]);
  const onMain = colour(['text_on_main', 'on_main', 'letters_on_main', 'ground', 'background'], [255, 255, 255]);
  const ground = colour(['ground', 'background', 'paper', 'base'], [255, 255, 255]);
  const strokes = strokesOf(model.app.name);
  return new Map([
    ['shared/generated/brand/icon.png', draw(1024, main, onMain, strokes, 0.5)],
    ['shared/generated/brand/splash.png', draw(1024, ground, main, strokes, 0.3)],
  ]);
}

function strokesOf(name: string): [Point, Point][] {
  const letter = name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase();
  return (LETTERS[letter] ?? NO_LETTER).split('|').flatMap((line) => {
    const points = line.split(' ').map((at): Point => [Number(at[0]), Number(at[1])]);
    return points.slice(1).map((to, i): [Point, Point] => [points[i]!, to]);
  });
}

/** `share`: how much of the height the letter takes. */
function draw(size: number, back: Colour, front: Colour, strokes: [Point, Point][], share: number): Uint8Array {
  const unit = (size * share) / 6;
  const left = size / 2 - 2 * unit;
  const top = size / 2 - 3 * unit;
  const half = unit * 0.55;
  const lines = strokes.map(([a, b]) => [left + a[0] * unit, top + a[1] * unit, left + b[0] * unit, top + b[1] * unit] as const);
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    let at = y * (size * 3 + 1) + 1; // the first byte of a row is its filter: none
    const near = y > top - unit && y < top + 7 * unit;
    for (let x = 0; x < size; x += 1) {
      let cover = 0;
      if (near && x > left - unit && x < left + 5 * unit) {
        let closest = Infinity;
        for (const [ax, ay, bx, by] of lines) closest = Math.min(closest, distance(x + 0.5, y + 0.5, ax, ay, bx, by));
        cover = Math.min(1, Math.max(0, half - closest + 0.5));
      }
      for (let c = 0; c < 3; c += 1) rows[at++] = Math.round(back[c]! + (front[c]! - back[c]!) * cover);
    }
  }
  return png(size, rows);
}

function distance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.sqrt((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2);
}

function png(size: number, rows: Buffer): Uint8Array {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8); // 8 bits, red green blue
  return new Uint8Array(Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]));
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  out.set(body, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}

function crc(data: Buffer): number {
  let value = 0xffffffff;
  for (const byte of data) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
  }
  return (value ^ 0xffffffff) >>> 0;
}
