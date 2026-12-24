import { ellipse, sn } from "./math";

/**
 * Jugnu: the fireflies of the night. Each flight stays low near the plants; soft lantern pulses
 * are staggered over the 24-second clock and only the abdomen glows. Centre, flight radius,
 * nearness, phase and the moments of each flash (seconds).
 */
const GLADE: readonly (readonly [number, number, number, number, number, number, readonly number[]])[] = [
  [299, 564, 48, 40, 0.94, 1.7, [0.25, 6.85, 10.85, 16.4, 20.8]],
  [477, 605, 48, 22, 0.65, 0.35, [1.65, 5.16, 9.7, 15.07, 20.1]],
  [227, 641, 29, 23, 0.73, 3.46, [2.65, 7.61, 12.32, 17.3, 22.94]],
  [1390, 663, 38, 31, 1, 4.3, [1.07, 5.8, 10.1, 14.1, 19.1, 22.45]],
  [1555, 587, 52, 36, 0.72, 1, [2.98, 8.11, 13.02, 16.78, 20.4]],
  [1196, 593, 42, 28, 0.63, 2.77, [0.09, 4.4, 9.21, 13.71, 18.2, 23.4]],
  [556, 544, 38, 27, 0.66, 5.14, [3.8, 8.39, 13.1, 17.76, 21.9]],
  [1622, 711, 21, 27, 0.87, 0, [4.53, 7.19, 11.84, 16.07, 20.1]],
];

/**
 * `twilight` is how far the night has come (0..1); the fireflies appear last as night falls and
 * fade first at dawn. `f` dims the ones in the busy middle while the page is in use.
 */
export function fireflies(
  ctx: CanvasRenderingContext2D,
  t: number,
  f: number,
  strength: number,
  twilight: number,
) {
  if (twilight < 0.005) return;
  const c = ctx;
  for (const [cx, cy, rx, ry, scale, phase, blinks] of GLADE) {
    let light = 0;
    for (const at of blinks) {
      const dt = ((t - at + 36) % 24) - 12;
      if (Math.abs(dt) < 1.6) {
        const tau = dt < 0 ? 0.31 : 0.52;
        light = Math.max(light, Math.exp(-0.5 * (dt / tau) ** 2));
      }
    }
    const focus = 1 - f * ((cx > 265 && cx < 625) || (cx > 700 && cx < 1380) ? 0.95 : 0.34);
    const intensity = light * focus * twilight;
    if (intensity < 0.012) continue;
    const x =
      cx + rx * (0.76 * sn(t, 2, phase) + 0.23 * sn(t, 5, phase * 2)) + 9 * strength * sn(t, 4, phase);
    const y = cy + ry * (0.79 * sn(t, 3, phase * 1.5) + 0.13 * sn(t, 8, phase)) + 0.83 * sn(t, 11, phase);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.rotate(0.5 * sn(t, 5, phase) + 0.9 * sn(t, 2, phase));
    c.globalAlpha = intensity * 0.76;
    ellipse(c, 0, -2.15, 1.02, 2.33, 0, "#14261d");
    c.globalCompositeOperation = "lighter";
    const glow = c.createRadialGradient(0, 0, 0.4, 0, 0, 18);
    glow.addColorStop(0, "#fff68fde");
    glow.addColorStop(0.18, "#d2f6417c");
    glow.addColorStop(0.48, "#cbee3723");
    glow.addColorStop(1, "#ccd52c00");
    ellipse(c, 0, 0, 18, 18, 0, glow);
    c.globalAlpha = intensity;
    ellipse(c, 0, 0, 1.53, 2.01, 0, "#fff38c");
    c.restore();
  }
}
