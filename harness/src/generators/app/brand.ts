/**
 * The app's icon and splash picture. Without a logo of the owner's it is a mark: the initials of the name (two words give
 * two) in the look's colours, with a soft shadow, on a ground that runs from the main colour to a darker shade of it,
 * and one of three figures picked by the name, so that two apps do not share a face. On the splash the same thing is a
 * rounded badge in the middle of the app's own ground.
 * The letters are drawn from strokes kept here and packed as PNG with Node's own zlib: a font of the machine would give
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
  const { strokes, width } = strokesOf(model.app.name);
  const figure = [...model.app.name].reduce((sum, c) => sum + c.codePointAt(0)!, 0) % 3;
  const mark = { strokes, width, figure };
  return new Map([
    ['shared/generated/brand/icon.png', draw(1024, mark, { main, onMain, ground: null })],
    ['shared/generated/brand/splash.png', draw(1024, mark, { main, onMain, ground })],
  ]);
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'for', 'my', 'of', 'the', 'to', 'our', 'your']);

/** The initials of the name, at most two, side by side on the letters' grid. */
function strokesOf(name: string): { strokes: [Point, Point][]; width: number } {
  const words = name.normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const telling = words.filter((word) => !SMALL_WORDS.has(word.toLowerCase()));
  const letters = (telling.length ? telling : words).slice(0, 2).map((word) => word.charAt(0).toUpperCase());
  const strokes = (letters.length ? letters : ['']).flatMap((letter, place) => (LETTERS[letter] ?? NO_LETTER).split('|').flatMap((line) => {
    const points = line.split(' ').map((at): Point => [Number(at[0]) + place * 6, Number(at[1])]);
    return points.slice(1).map((to, i): [Point, Point] => [points[i]!, to]);
  }));
  return { strokes, width: letters.length === 2 ? 10 : 4 };
}

const mix = (a: Colour, b: Colour, share: number): Colour => [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share, a[2] + (b[2] - a[2]) * share];
const clamp = (value: number): number => Math.min(1, Math.max(0, value));

interface Mark { strokes: [Point, Point][]; width: number; figure: number }

/** How much of the dot at `px, py` belongs to the figure behind the letters: a ring, a sun in the corner, or a bar below. */
function figureAt(figure: number, px: number, py: number, from: number, side: number): number {
  const middle = from + side / 2;
  if (figure === 0) return 0.34 * clamp(side * 0.018 - Math.abs(Math.hypot(px - middle, py - middle) - side * 0.4) + 0.5);
  if (figure === 1) return 0.14 * clamp(side * 0.62 - Math.hypot(px - (from + side * 0.86), py - (from + side * 0.1)) + 0.5);
  return 0.7 * clamp(side * 0.028 - distance(px, py, middle - side * 0.17, from + side * 0.8, middle + side * 0.17, from + side * 0.8) + 0.5);
}

/**
 * `ground` null: the icon, edge to edge (a phone rounds it itself). Else a badge of the icon in the middle of that ground.
 */
function draw(size: number, mark: Mark, o: { main: Colour; onMain: Colour; ground: Colour | null }): Uint8Array {
  const side = o.ground ? size * 0.46 : size; // the icon, or the badge inside the splash
  const from = (size - side) / 2;
  const radius = o.ground ? side * 0.24 : 0;
  // two initials stand a little smaller, so that both keep room at their sides
  const unit = (side * (mark.width > 4 ? 0.34 : 0.46)) / 6;
  const left = size / 2 - (mark.width / 2) * unit;
  const top = size / 2 - 3 * unit;
  const half = unit * (mark.width > 4 ? 0.62 : 0.56);
  const drop = side * 0.022;
  const lines = mark.strokes.map(([a, b]) => [left + a[0] * unit, top + a[1] * unit, left + b[0] * unit, top + b[1] * unit] as const);
  const low = mix(o.main, [0, 0, 0], 0.3);
  const near = (x: number, y: number) => y > top - unit && y < top + 7 * unit + drop && x > left - unit && x < left + (mark.width + 1) * unit + drop;
  const closest = (x: number, y: number) => lines.reduce((least, [ax, ay, bx, by]) => Math.min(least, distance(x, y, ax, ay, bx, by)), Infinity);
  const rows = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y += 1) {
    let at = y * (size * 3 + 1) + 1; // the first byte of a row is its filter: none
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5, py = y + 0.5;
      // how much of this dot lies inside the rounded square
      const dx = Math.max(from + radius - px, 0, px - (from + side - radius));
      const dy = Math.max(from + radius - py, 0, py - (from + side - radius));
      const inside = o.ground ? clamp(radius - Math.hypot(dx, dy) + 0.5) : 1;
      let colour: Colour = o.ground ?? o.main;
      if (inside > 0) {
        const along = clamp((px - from + (py - from)) / (2 * side));
        let face = mix(o.main, low, along);
        const behind = figureAt(mark.figure, px, py, from, side);
        if (behind > 0) face = mix(face, o.onMain, behind);
        if (near(px, py)) {
          const shadow = clamp((half + drop - closest(px - drop, py - drop)) / drop);
          face = mix(face, [0, 0, 0], 0.2 * shadow);
          face = mix(face, o.onMain, clamp(half - closest(px, py) + 0.5));
        }
        colour = mix(colour, face, inside);
      }
      for (let c = 0; c < 3; c += 1) rows[at++] = Math.round(colour[c]!);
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
