import { ease, PERIOD, sn, TAU } from "./math";
import { air } from "./wind";

/**
 * Loose petals on the breeze, in the colours of the pollen and the cosmos: start time, length of
 * the flight, start x and y, travel, drop, lift, size and whether the petal is white. The first
 * eleven fly on the left, the rest on the right.
 */
const POLLEN: readonly (readonly [number, number, number, number, number, number, number, number, number])[] =
  [
    [0.55, 9.5, 173, 202, 575, 452, 102, 18, 0],
    [2.5, 9.1, 206, 433, 450, 112, 118, 13, 0],
    [5.1, 8.6, 294, 329, 392, 189, 94, 13, 1],
    [8.8, 8.3, 120, 265, 563, 323, 160, 21, 0],
    [10.15, 9.3, 182, 196, 414, 258, 70, 15, 0],
    [12.14, 7.66, 226, 438, 424, 147, 137, 14, 0],
    [15, 8.7, 311, 304, 377, 136, 98, 16, 1],
    [17.35, 9.8, 215, 438, 531, 122, 165, 19, 0],
    [19.3, 8.5, 151, 251, 575, 341, 130, 16, 0],
    [21.2, 10.35, 205, 405, 506, 87, 122, 11, 1],
    [23.47, 8.63, 180, 220, 459, 374, 98, 11, 0],
    [1.1, 9.4, 1110, 576, 656, -17, 139, 9, 1],
    [6.85, 10.8, 1310, 522, 429, -120, 98, 13, 0],
    [10.43, 9.6, 1140, 624, 590, -60, 53, 8, 0],
    [15.24, 9.9, 1050, 660, 759, -126, 123, 12, 1],
    [19.75, 9.35, 1276, 545, 480, -65, 106, 14, 0],
  ];

type Pt = [number, number];

/**
 * A petal is a thin, cupped surface: its two rims are projected through yaw and roll, so the
 * back-lighting and the visible width change together as it turns. Daytime only.
 */
export function drifting(ctx: CanvasRenderingContext2D, t: number, f: number, strength: number) {
  const c = ctx;
  for (let i = 0; i < POLLEN.length; i++) {
    const petal = POLLEN[i];
    if (!petal) continue;
    const [start, len, x0, y0, travel, drop, lift, r, white] = petal;
    const u = ((t - start + PERIOD) % PERIOD) / len;
    if (u >= 1) continue;
    const seed = i * 23.7 + 6.43;
    const d = Math.PI * u;
    const travelU = u + 0.032 * Math.sin(TAU * u + seed) * Math.sin(d);
    const x = x0 + travelU * travel + 7 * sn(t, 5, seed) + 6 * air(t, x0);
    const y =
      y0 +
      drop * u -
      lift * Math.sin(d) * (0.73 + 0.31 * Math.cos(1.95 * d + seed)) +
      (7 + 6 * strength) * Math.sin(d * 4.65 + seed) +
      9 * air(t, x0);
    const alpha =
      ease(u, 0, 0.145) * (1 - ease(u, 0.77, 1)) * (i < 11 ? (1 - 0.93 * f) * 0.97 : 0.87 - f * 0.17);
    if (alpha < 0.02) continue;
    const spin = 0.7 * d + Math.sin(4 * d + seed) * 0.51 + seed * 1.2;
    const yaw = Math.sin(2 * d + seed * 0.78) * 0.72;
    const angle =
      0.45 * Math.sin(d * 2.44 + seed) +
      0.36 * Math.cos(4 * d + seed * 0.36) +
      Math.atan2(drop - lift * Math.cos(d) * Math.PI, travel) * 0.72;
    const radius = r * (0.6 + 0.44 * Math.sin(d));
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(radius, radius);
    c.globalAlpha = alpha;
    const rimA: Pt[] = [];
    const rimB: Pt[] = [];
    const mid: Pt[] = [];
    const crease: Pt[] = [];
    for (let k = 0; k <= 16; k++) {
      const l = k / 16;
      const v = l * 2 - 1;
      const s = Math.sin(l * Math.PI);
      let width = 0.49 * s ** 0.58 * (0.65 + 0.6 * l);
      if (k === 16) width = 0;
      const twist = spin + 0.61 * v + 0.17 * sn(t, 13, seed);
      const X = v * Math.cos(yaw);
      const Y = -0.24 * s + 0.11 * sn(t, 6, seed) * v;
      const rad = (side: number): Pt => [
        X + side * width * Math.sin(yaw) * Math.sin(twist),
        Y + side * width * Math.cos(twist) + width * side * side * 0.38 * Math.sin(twist),
      ];
      rimA.push(rad(-1));
      rimB.push(rad(1));
      mid.push([X, Y]);
      crease.push(rad(0.55));
    }
    const grad = c.createLinearGradient(-1, -0.43, 0.68, 0.45);
    grad.addColorStop(0, white ? "#fff1c9" : "#ffb7a0");
    grad.addColorStop(0.36, white ? "#fffef0" : "#ffdece");
    grad.addColorStop(0.75, white ? "#f6d9c1" : Math.sin(spin) > 0.2 ? "#fa809f" : "#e9517c");
    grad.addColorStop(1, white ? "#f2ba87" : "#cf4c61");
    const curve = (a: readonly Pt[]) => {
      c.beginPath();
      const [first, ...rest] = a;
      if (!first) return;
      c.moveTo(first[0], first[1]);
      for (const p of rest) c.lineTo(p[0], p[1]);
    };
    curve(rimA.concat([...rimB].reverse()));
    c.fillStyle = grad;
    c.fill();
    c.strokeStyle = white ? "#fff5ddc7" : "#ffd8c594";
    c.lineWidth = 0.043;
    c.stroke();
    curve(rimA.concat([...mid].reverse()));
    c.fillStyle = Math.cos(spin) < 0 ? "#a2404938" : "#fff8da32";
    c.fill();
    curve(mid);
    c.strokeStyle = "#ffefc87d";
    c.lineWidth = 0.038;
    c.stroke();
    curve(crease);
    c.strokeStyle = "#fff8db61";
    c.lineWidth = 0.022;
    c.stroke();
    c.restore();
  }
}
