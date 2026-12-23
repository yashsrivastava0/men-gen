import type { SizeId } from "~/session/types";

/**
 * Where the blank screens lie when a size is pointed at: spread out behind the phone like two wings, one
 * to three rows deep. No React here; tests/unit/questions-wings.test.ts.
 */

/** About as many screens as an app of this size has. */
export const SCREENS: Record<SizeId, number> = { small: 10, medium: 26, large: 48 };

/** A blank screen is drawn this big (in pixels) and only ever scaled down. */
export const SHEET = { w: 104, h: 224 } as const;

export interface Lying {
  /** Its middle, from the phone's middle. */
  x: number;
  y: number;
  /** Degrees. */
  turn: number;
  scale: number;
  /** 0 lies closest to the phone. */
  row: number;
}

interface Box {
  w: number;
  h: number;
}

/** How deep the wings are, and how big a screen in them is, for a number of screens. */
const DEPTH = [
  { most: 12, rows: [5], scale: 0.86, spread: 0.8 },
  { most: 30, rows: [6, 7], scale: 0.7, spread: 0.92 },
  { most: Number.POSITIVE_INFINITY, rows: [7, 8, 9], scale: 0.58, spread: 1 },
] as const;

/** A little disorder, always the same: laid out by hand, not by a ruler. */
const nudge = (i: number, k: number) => Math.sin(i * 12.9898 + k * 78.233) % 1;

export function fanOut(count: number, stage: Box, phone: Box): Lying[] {
  const depth = DEPTH.find((d) => count <= d.most) ?? DEPTH[2];
  const beside = Math.max(phone.w * 0.3, stage.w / 2 - phone.w / 2);
  // on a small stage the screens are smaller too, so a wing never hides behind the phone
  const scale = Math.min(
    depth.scale,
    (beside * 1.5) / SHEET.w / (depth.rows.length + 0.4),
    phone.h / SHEET.h / 2,
  );
  const sheet = { w: SHEET.w * scale, h: SHEET.h * scale };
  const reach = Math.min(stage.h, phone.h * 1.12) / 2 - sheet.h / 2;
  const loose = sheet.h * 0.03;
  const places: Lying[] = [];
  depth.rows.forEach((n, row) => {
    const step = (beside - sheet.w * 0.5) / depth.rows.length;
    const middle = phone.w / 2 + sheet.w * 0.34 + step * (row + (depth.rows.length === 1 ? 0.5 : 0.42));
    for (let i = 0; i < n; i++) {
      // from the top of the wing (-1) to its foot (1)
      const t = (2 * i) / (n - 1) - 1;
      for (const side of [-1, 1]) {
        const k = places.length;
        places.push({
          x: side * (middle - t * t * step * 0.42 + nudge(k, 1) * loose),
          y: t * reach * depth.spread + nudge(k, 2) * loose,
          turn: side * (t * 13 + nudge(k, 3) * 2.4),
          scale: scale * (1 - row * 0.03),
          row,
        });
      }
    }
  });
  return places.slice(0, count);
}
