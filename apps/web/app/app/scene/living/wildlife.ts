import type { Flower } from "./grove";
import { ease, ellipse, mix, PERIOD, smooth, sn, TAU } from "./math";

/**
 * The small red beetle stays on the broad leaf under the poppy. One complete walk includes a pause
 * and a turn at both ends; its path closes at 24 s. Daytime only.
 */
export function ladybird(ctx: CanvasRenderingContext2D, beetle: CanvasImageSource, t: number, f: number) {
  const a = (TAU * t) / PERIOD;
  const pause = 1 - 0.68 * Math.cos(a * 2);
  const u = 0.5 + 0.5 * Math.sin(a - 0.27 * Math.sin(2 * a));
  const stride = sn(t, 55, 0.1) * pause;
  const x = 216 + 57 * u;
  const y = 708 - 20 * u + 1.7 * sn(t, 2, 0.3) + 0.28 * stride;
  const heading =
    1.32 + Math.PI * (0.5 + 0.5 * Math.tanh(-5.2 * Math.cos(a))) + 0.16 * sn(t, 5, 1) + 0.035 * stride;
  const c = ctx;
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.globalAlpha = 0.94 - f * 0.23;
  ellipse(c, 1, 1.7, 9.8, 12.1, 0.12, "#0a1c009e");
  c.drawImage(beetle, -16, -16, 32.5, 32.5);
  c.restore();
}

/**
 * The moth's flight: time, position in the photo, wingspan and heading. It goes to and from a
 * flower rather than crossing the app or the prompt.
 */
const STOPS: readonly (readonly [number, number, number, number, number])[] = [
  [0, 83, 327, 17, 0.45],
  [2, 213, 291, 26, 0.98],
  [3.7, 245, 195, 32, 1.1],
  [5.6, 329, 208, 35, 2.02],
  [6.9, 376, 236, 33, 2.95],
  [8.5, 351, 274, 33, 3.2],
  [10.2, 352, 272, 33, 3.2],
  [11.1, 405, 235, 35, 2.08],
  [12.9, 457, 282, 30, 2.66],
  [14.55, 470, 391, 25, 3.5],
  [16.3, 434, 446, 26, 4.55],
  [18.25, 365, 430, 28, 5.54],
  [20.1, 268, 313, 28, 5.09],
  [21.5, 237, 288, 25, 4.21],
  [23.5, 91, 352, 17, 4.8],
  [24, 83, 327, 17, 4.8],
];

const stop = (i: number) => STOPS[Math.max(0, Math.min(STOPS.length - 1, i))] ?? STOPS[0] ?? [0, 0, 0, 0, 0];

function onFlight(t: number): [number, number, number, number] {
  let i = 0;
  while (i < STOPS.length - 2 && stop(i + 1)[0] < t) i++;
  const a = stop(i);
  const b = stop(i + 1);
  const p = stop(i - 1);
  const q = stop(i + 2);
  const span = b[0] - a[0];
  const u = (t - a[0]) / span;
  const v = 1 - u;
  const at = (k: 1 | 2 | 3 | 4) =>
    mix(a[k], b[k], smooth(u)) +
    u * v * span * (((b[k] - p[k]) / (b[0] - p[0])) * v - ((q[k] - a[k]) / (q[0] - a[0])) * u);
  return [at(1), at(2), at(3), at(4)];
}

/**
 * The white ermine moth of the night: it flutters in, settles on the white cosmos for about two
 * seconds, and leaves. Both wings hinge beside the thorax; a slight pitch couples elevation to a
 * rearward sweep, the nearer wing catching more light as it banks. The caller sets the context's
 * global alpha for the light change; the moth multiplies its own fade into it.
 */
export function visit(
  ctx: CanvasRenderingContext2D,
  moth: HTMLImageElement,
  t: number,
  f: number,
  strength: number,
  rig: readonly Flower[],
) {
  const opacity = ctx.globalAlpha * ease(t, 0.12, 1.95) * (1 - ease(t, 21.55, 23.82)) * (1 - f * 0.94);
  if (opacity < 0.003) return;
  const white = rig[0];
  if (!white) return;
  let [x, y, width, heading] = onFlight(t);
  const landed = ease(t, 7.26, 8.39) * (1 - ease(t, 10.11, 11.04));
  const stem = white.trajectory(t, strength);
  x = mix(x + 4.4 * sn(t, 20, 1.2) + 2.6 * sn(t, 38, 0.8), stem.X + 19 + 83 * Math.sin(stem.angle), landed);
  y = mix(
    y + 4.3 * sn(t, 31, 2) + 1.6 * sn(t, 57, 0.2),
    stem.Y - 82 * stem.pitch + 19 * Math.sin(stem.angle),
    landed,
  );
  const c = ctx;
  const w = moth.naturalWidth;
  const h = moth.naturalHeight;
  const beat = TAU * (t * 8.5 + 0.34 * sn(t, 9, 0) + 0.061 * sn(t, 37, 1));
  const roll = (1 - landed) * (0.12 * sn(t, 23, 0.42) + 0.18 * sn(t, 13, 0.1));
  c.save();
  c.translate(x, y);
  c.rotate(heading + 0.052 * sn(t, 21, 2) * (1 - landed) + 0.04 * landed * sn(t, 2, 0));
  c.scale(width / w, (width / w) * (0.9 + 0.09 * landed));
  for (const side of [-1, 1]) {
    const axis = w * side * 0.065;
    const a =
      (0.61 + 0.61 * Math.sin(beat)) * (1 - landed) + (0.45 + 0.17 * sn(t, 12, 1)) * landed + roll * side;
    const outward = Math.max(0.22, Math.cos(a));
    const pitch = side * (0.32 * Math.sin(a) - 0.05);
    const slice = w * 0.437;
    c.save();
    c.translate(axis, 0);
    c.transform(outward, pitch, 0, 1, 0, 0);
    c.globalAlpha = opacity * (0.72 + 0.2 * outward);
    c.drawImage(moth, side === 1 ? w - slice : 0, 0, slice, h, side === 1 ? 0 : -slice, -0.43 * h, slice, h);
    c.restore();
  }
  c.globalAlpha = opacity * 0.98;
  c.drawImage(moth, 0.432 * w, 0, 0.136 * w, h, -0.068 * w, -0.43 * h, 0.136 * w, h);
  c.restore();
}
