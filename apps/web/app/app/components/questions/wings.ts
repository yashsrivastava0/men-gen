import type { SizeId } from "~/session/types";

/**
 * Where the blank screens lie when a size is pointed at: spread out on both sides of the phone, next to
 * each other, so ten, twenty-six and forty-eight look like it. No React here;
 * tests/unit/questions-wings.test.ts.
 */

/** About as many screens as an app of this size has. */
export const SCREENS: Record<SizeId, number> = { small: 10, medium: 26, large: 48 };

/** A blank screen is drawn this big (in pixels) and only ever scaled down. */
export const SHEET = { w: 104, h: 224 } as const;

/** The room one screen takes, of its own size: there is a little air between them. */
const PITCH = { x: 1.26, y: 1.09 } as const;
/** No screen is drawn bigger than this, however few there are. */
const BIGGEST = 0.78;

export interface Lying {
  /** Its middle, from the phone's middle. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
  scale: number;
  /** 0 lies closest to the phone. */
  column: number;
}

export interface Box {
  w: number;
  h: number;
}

/** A little disorder, always the same: laid out by hand, not by a ruler. */
const nudge = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) % 1;

/** The number of columns in which this many screens are biggest, and how big they are then. */
function columnsFor(count: number, room: Box): { columns: number; scale: number } {
  let best = { columns: 1, scale: 0 };
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const scale = Math.min(
      BIGGEST,
      room.w / columns / (SHEET.w * PITCH.x),
      room.h / rows / (SHEET.h * PITCH.y),
    );
    if (scale > best.scale + 0.001) best = { columns, scale };
  }
  return best;
}

export function fanOut(count: number, stage: Box, phone: Box): Lying[] {
  const side = Math.ceil(count / 2);
  const edge = stage.w * 0.02;
  const room = { w: (stage.w - phone.w) / 2 - 2 * edge, h: stage.h * 0.96 };
  const { columns, scale } = columnsFor(side, room);
  const step = { x: SHEET.w * scale * PITCH.x, y: SHEET.h * scale * PITCH.y };
  const loose = SHEET.w * scale * 0.05;
  const places: Lying[] = [];
  let left = side;
  for (let column = 0; column < columns; column++) {
    // columns of nearly the same length, each around the middle of the phone
    const rows = Math.ceil(left / (columns - column));
    left -= rows;
    for (let i = 0; i < rows; i++) {
      const y = (i - (rows - 1) / 2) * step.y;
      // from the top of the wing (-1) to its foot (1)
      const t = y / (room.h / 2);
      for (const to of [-1, 1]) {
        const k = places.length;
        places.push({
          x: to * (phone.w / 2 + edge + step.x * (column + 0.5) - t * t * loose + nudge(k, 1) * loose),
          y: y + nudge(k, 2) * loose,
          turn: to * t * 3 + nudge(k, 3) * 2,
          scale,
          column,
        });
      }
    }
  }
  return places.slice(0, count);
}
