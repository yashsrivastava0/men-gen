import type { Flower } from "./grove";
import { clamp, context2d, ease, ellipse, line, mix, smooth, sn, surface, TAU } from "./math";

/**
 * One small black-and-gold worker bee. The fur is rendered once at high resolution; the
 * transparent wing sweeps, legs, head angle and the landing are drawn at frame time.
 */
export function beeBody(): HTMLCanvasElement {
  const canvas = surface(480, 240);
  const c = context2d(canvas);
  c.translate(245, 120);
  c.scale(10, 10);
  let state = 207;
  const rnd = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
  type Tone = (u: number, v: number) => readonly [number, number, number, number];
  function fuzz(x: number, y: number, w: number, h: number, color: Tone) {
    ellipse(c, x, y, w, h, 0, "#24190f");
    for (let i = 0; i < 4900; i++) {
      const a = TAU * rnd();
      const r = Math.sqrt(rnd());
      const u = r * Math.cos(a);
      const v = r * Math.sin(a);
      const xx = x + u * w;
      const yy = y + v * h;
      const full = 0.6 + rnd() * 1.1;
      const brightness = (0.45 - v * 0.5 - 0.18 * u) * 0.69 + rnd() * 0.29;
      const [hue, sat, min, range] = color(u, v);
      c.strokeStyle = `hsl(${hue} ${sat}% ${min + brightness * range}%)`;
      c.lineWidth = 0.14 + 0.26 * rnd();
      c.beginPath();
      c.moveTo(xx, yy);
      c.lineTo(xx + full * (u - 0.5) + (rnd() - 0.5) * 0.72, yy + full * v + (rnd() - 0.5) * 0.46);
      c.stroke();
    }
  }
  c.save();
  c.translate(-8.1, 1.2);
  c.rotate(-0.2);
  fuzz(0, 0, 9.6, 6.6, (u) =>
    u < -0.6 ? [42, 34, 38, 56] : u > -0.13 && u < 0.39 ? [39, 93, 18, 62] : [23, 32, 3, 14],
  );
  c.restore();
  fuzz(3, -0.5, 7.5, 7.2, (u) => (u > 0.05 && u < 0.7 ? [41, 99, 17, 56] : [24, 23, 3, 15]));
  fuzz(11, 1, 4.9, 4.8, () => [27, 29, 2, 14]);
  const eye = c.createRadialGradient(11.9, -0.8, 0.3, 12.45, 1, 3);
  eye.addColorStop(0, "#a7c5d1");
  eye.addColorStop(0.24, "#37404c");
  eye.addColorStop(0.5, "#141820");
  eye.addColorStop(1, "#080606");
  ellipse(c, 12.3, 0.8, 2.2, 3.3, -0.2, eye);
  ellipse(c, 11.7, -0.88, 0.47, 0.4, 0, "#fff");
  return canvas;
}

function wing(c: CanvasRenderingContext2D, b: number, alpha: number) {
  c.save();
  c.translate(3, -4);
  c.rotate(b);
  c.globalAlpha *= alpha;
  const fill = c.createLinearGradient(0, 0, -18, 0);
  fill.addColorStop(0, "#fdf2c778");
  fill.addColorStop(0.73, "#ecf8ffad");
  fill.addColorStop(1, "#ffffeeef");
  line(
    c,
    [
      [0, 0],
      [-4, -2, -17, -8, -20, -3],
      [-23, 2, -13, 6, 0, 0],
    ],
    "#754d3082",
    0.45,
  );
  c.fillStyle = fill;
  c.fill();
  line(
    c,
    [
      [0, 0],
      [-13, -2, -19, -2],
    ],
    "#633d28ad",
    0.48,
  );
  line(
    c,
    [
      [-7, -0.8],
      [-14, 2],
      [-17, -1.9],
      [-15, -4.3],
    ],
    "#633d2865",
    0.49,
  );
  c.restore();
}

/** Time, position in the photo, nearness to the lens and facing, in order along the flight. */
const STOPS: readonly (readonly [number, number, number, number, number])[] = [
  [1.18, -30, 315, 0.56, 1],
  [1.84, 68, 307, 0.72, 1],
  [2.34, 173, 253, 0.83, 1],
  [2.98, 236, 181, 0.81, 1],
  [3.38, 235, 169, 0.85, -1],
  [4.08, 162, 149, 0.86, -1],
  [4.68, 147, 158, 0.86, -1],
  [5.14, 157, 156, 0.84, 1],
  [5.69, 181, 147, 0.83, 1],
  [6.5, 257, 225, 0.84, 1],
  [7.07, 316, 206, 0.92, 1],
  [7.71, 375, 233, 1, 1],
  [8.16, 386, 249, 1, -1],
  [8.72, 362, 270, 0.91, -1],
  [9.85, 362, 270, 0.91, -1],
  [10.38, 385, 248, 0.96, 1],
  [10.95, 449, 234, 0.92, 1],
  [11.5, 475, 277, 0.81, 1],
  [12.42, 572, 298, 0.58, 1],
  [13.65, 631, 428, 0.18, 1],
];

const stop = (i: number) => STOPS[Math.max(0, Math.min(STOPS.length - 1, i))] ?? STOPS[0] ?? [0, 0, 0, 0, 0];

function beePath(t: number): [number, number, number, number] {
  let j = 0;
  while (j < STOPS.length - 2 && stop(j + 1)[0] < t) j++;
  const a = stop(j);
  const b = stop(j + 1);
  const prev = stop(j - 1);
  const next = stop(j + 2);
  const dt = b[0] - a[0];
  const u = clamp((t - a[0]) / dt);
  const v = 1 - u;
  const at = (k: 1 | 2 | 3 | 4) => {
    if (k === 4) return mix(a[k], b[k], ease(u, 0.21, 0.81));
    const velA = (b[k] - prev[k]) / (b[0] - prev[0]);
    const velB = (next[k] - a[k]) / (next[0] - a[0]);
    return mix(a[k], b[k], smooth(u)) + dt * (u * v * v * velA - v * u * u * velB);
  };
  return [at(1), at(2), at(3), at(4)];
}

/**
 * The bee crosses from the left, visits the white cosmos (landing on the moving head for about a
 * second and a half) and leaves low toward the middle. `f` is how much the page is in use: the bee
 * fades before it reaches the busy middle.
 */
export function bumble(
  ctx: CanvasRenderingContext2D,
  body: HTMLCanvasElement,
  t: number,
  f: number,
  strength: number,
  rig: readonly Flower[],
) {
  if (t <= 1.18 || t >= 13.65) return;
  const white = rig[0];
  if (!white) return;
  let [x, y, scale, dir] = beePath(t);
  const rest = ease(t, 8.1, 8.74) * (1 - ease(t, 9.85, 10.43));
  const end = white.trajectory(t, strength);
  const ox = end.X + 29 * Math.cos(end.angle) + 84 * Math.sin(end.angle);
  const oy = end.Y + 29 * Math.sin(end.angle) - 84 * Math.cos(end.angle) * end.pitch;
  x = mix(x + 3.9 * sn(t, 39) + 1.2 * sn(t, 94), ox, rest);
  y = mix(y + 3.2 * sn(t, 50, 0.4) + 1.05 * sn(t, 85), oy, rest);
  const opacity = ease(t, 1.18, 2.1) * (1 - ease(t, 11.45, 13.65)) * (1 - f * ease(x, 214, 298));
  if (opacity <= 0.001) return;
  const c = ctx;
  c.save();
  c.globalAlpha = opacity;
  c.translate(x, y);
  c.rotate(0.07 * Math.sin(t * 13) + 0.18 * Math.sin(t * 4));
  c.scale(scale * (dir < 0 ? -1 : 1) * (0.54 + 0.46 * Math.abs(dir)), scale);
  c.lineCap = "round";
  const buzz = (1 - rest) * (0.62 + 0.39 * Math.sin(t * 79));
  const reach = 2.7 * rest;
  const wings = (depth: number) => {
    for (let i = 0; i < 5; i++)
      wing(
        c,
        -0.03 + 0.16 * depth + (1 - rest) * (0.23 + i * 0.35) + 0.1 * buzz,
        rest * 0.12 + (1 - rest) * 0.103,
      );
    wing(c, -0.025 + (1 - rest) * (0.26 + 1.21 * buzz) + depth * 0.37, 0.36 + 0.51 * rest);
  };
  wings(1);
  for (let i = 0; i < 2; i++) {
    const offset = (i ? -0.6 : 1) * 1.45;
    line(
      c,
      [
        [8, 2],
        [9, 6],
        [13 + offset, 8 + reach],
        [15 + offset, 9.3 + reach],
      ],
      "#2c2017",
      0.84,
    );
    line(
      c,
      [
        [2, 4],
        [-0.4, 8],
        [-6 + offset, 11 + reach],
        [-8, 10 + reach],
      ],
      "#231c15",
      0.87,
    );
    line(
      c,
      [
        [1, 3],
        [-6, 6],
        [-11, 10 + offset],
        [-15, 10 + reach * 0.7],
      ],
      "#241710",
      1.13,
    );
    ellipse(c, -9, 8.5 + offset * 0.43, 2.55, 1.58, -0.45, "#ca7516");
  }
  c.drawImage(body, -24.5, -12, 48, 24);
  line(
    c,
    [
      [12, -2],
      [15, -7, 20, -5],
    ],
    "#382216",
    0.68,
  );
  line(
    c,
    [
      [12, -3],
      [14, -9, 18, -9],
    ],
    "#382216",
    0.68,
  );
  wings(0);
  c.restore();
}
