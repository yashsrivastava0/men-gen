/**
 * Shared numbers of the living meadow, ported from ChatGPT's V3 "Living Meadow"
 * (docs/frontend/design-assets/frontend-gpt-generated/03 Living Meadow/Source/work).
 * Everything in this folder works in the photograph's own pixels, 1672 × 941, with the origin at
 * the top left; the canvas is that size and CSS covers the window with it, like the photo.
 */

/** Width and height of the meadow photographs (day, twilight, night). */
export const W = 1672;
export const H = 941;

export const TAU = 2 * Math.PI;
/** Every motion in the meadow repeats after this many seconds, so the loop never shows a seam. */
export const PERIOD = 24;

export const clamp = (x: number) => Math.max(0, Math.min(x, 1));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (x: number) => {
  const c = clamp(x);
  return c * c * (3 - 2 * c);
};
/** 0 before `a`, 1 after `b`, a smooth step between. */
export const ease = (t: number, a: number, b: number) => smooth((t - a) / (b - a));
export const radians = (a: number) => (a * Math.PI) / 180;
/** A sine that completes `n` whole cycles in one 24-second period. */
export const sn = (t: number, n: number, phase = 0) => Math.sin((TAU * n * t) / PERIOD + phase);

export type Point = readonly [number, number];

/** A drawing surface the size given (an offscreen canvas element). */
export function surface(w: number, h: number): HTMLCanvasElement {
  const layer = document.createElement("canvas");
  layer.width = w;
  layer.height = h;
  return layer;
}

/** A 2D context that must exist (canvas 2D is supported everywhere the site runs). */
export function context2d(canvas: HTMLCanvasElement, options?: CanvasRenderingContext2DSettings) {
  const ctx = canvas.getContext("2d", options);
  if (!ctx) throw new Error("Canvas 2D is not available");
  return ctx;
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: number,
  b: number,
  angle: number,
  paint: string | CanvasGradient,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, a, b, angle, 0, TAU);
  ctx.fillStyle = paint;
  ctx.fill();
}

/**
 * A path of points: [x, y] is a straight line, [cx, cy, x, y] a quadratic curve and
 * [c1x, c1y, c2x, c2y, x, y] a cubic one.
 */
export type PathStep = readonly number[];

export function line(ctx: CanvasRenderingContext2D, path: readonly PathStep[], color: string, width: number) {
  ctx.beginPath();
  const [first, ...rest] = path;
  if (!first) return;
  ctx.moveTo(first[0] ?? 0, first[1] ?? 0);
  for (const p of rest) {
    if (p.length === 2) ctx.lineTo(p[0] ?? 0, p[1] ?? 0);
    else if (p.length === 4) ctx.quadraticCurveTo(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 0);
    else ctx.bezierCurveTo(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 0, p[4] ?? 0, p[5] ?? 0);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Fills a closed polygon in white (a mask shape). */
export function pathMask(ctx: CanvasRenderingContext2D, pts: readonly Point[]) {
  ctx.beginPath();
  const [first, ...rest] = pts;
  if (!first) return;
  ctx.moveTo(first[0], first[1]);
  for (const p of rest) ctx.lineTo(p[0], p[1]);
  ctx.closePath();
  ctx.fillStyle = "white";
  ctx.fill();
}
