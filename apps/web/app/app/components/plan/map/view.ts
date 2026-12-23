import type { Box, Size } from "./layout";

/** How the map lies in the window: the point (mx, my) of the map is seen at (x + mx * z, y + my * z). */
export interface View {
  x: number;
  y: number;
  z: number;
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The whole of `what`, as large as it goes in the free part of the window, in its middle. */
export function fitView(what: Box, room: Box, most = Number.POSITIVE_INFINITY): View {
  const z = Math.min(room.w / Math.max(1, what.w), room.h / Math.max(1, what.h), most);
  return {
    z,
    x: room.x + (room.w - what.w * z) / 2 - what.x * z,
    y: room.y + (room.h - what.h * z) / 2 - what.y * z,
  };
}

/** The same view at another zoom; what lies under (x, y) stays there. */
export function zoomAt(v: View, z: number, x: number, y: number): View {
  const k = z / v.z;
  return { z, x: x - (x - v.x) * k, y: y - (y - v.y) * k };
}

/**
 * Nearer to what is in the middle of the window. Between two lands nothing is: there the box closest to it
 * keeps its place and comes half of the way, so that a few steps never end in an empty part of the map.
 */
export function zoomOnto(v: View, z: number, boxes: readonly Box[], room: Box): View {
  const [x, y] = [room.x + room.w / 2, room.y + room.h / 2];
  let near = { x, y, far: Number.POSITIVE_INFINITY };
  for (const box of boxes) {
    const b = seen(v, box);
    const at = { x: clamp(x, b.x, b.x + b.w), y: clamp(y, b.y, b.y + b.h) };
    const far = Math.hypot(at.x - x, at.y - y);
    if (far < near.far) near = { ...at, far };
  }
  const to = zoomAt(v, z, near.x, near.y);
  return { z, x: to.x + (x - near.x) / 2, y: to.y + (y - near.y) / 2 };
}

/**
 * The nearest view that does not lose the map. What is smaller than the window lies in its middle; what is
 * larger can be moved until its edge has come in a little (`give`, a share of the window). The two meet
 * without a jump.
 */
export function keepIn(v: View, map: Size, room: Box, give = 0.22): View {
  const axis = (at: number, size: number, from: number, space: number) => {
    const over = size - space;
    if (over <= 0) return from - over / 2;
    const past = space * give * Math.min(1, over / (space * 0.5));
    return clamp(at, from - over - past, from + past);
  };
  return { z: v.z, x: axis(v.x, map.w * v.z, room.x, room.w), y: axis(v.y, map.h * v.z, room.y, room.h) };
}

/** Past the edge the map follows the hand only a third of the way. */
export function stretch(v: View, kept: View): View {
  return { z: v.z, x: kept.x + (v.x - kept.x) * 0.32, y: kept.y + (v.y - kept.y) * 0.32 };
}

/**
 * A view between two others. `even` changes the size by the same share all the way, which is how a zoom
 * looks steady; without it every point of the map moves in a straight line, together with the phone.
 */
export function between(a: View, b: View, k: number, even = true): View {
  if (!even || Math.abs(Math.log(b.z / a.z)) < 0.01)
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
  const z = a.z * (b.z / a.z) ** k;
  const part = (z - a.z) / (b.z - a.z);
  return { z, x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

/** Where a box of the map is seen. */
export const seen = (v: View, box: Box): Box => ({
  x: v.x + box.x * v.z,
  y: v.y + box.y * v.z,
  w: box.w * v.z,
  h: box.h * v.z,
});

/** The view in which `box` of the map is seen exactly at `place`: how the camera goes into a screen. */
export function viewOnto(box: Box, place: Box): View {
  const z = place.w / box.w;
  return { z, x: place.x - box.x * z, y: place.y - box.y * z };
}

/** The view moved just enough to show `box` with some air around it; the same view if it is visible. */
export function reveal(v: View, box: Box, room: Box, air = 24): View {
  const b = seen(v, box);
  const axis = (at: number, size: number, from: number, space: number) => {
    if (size + 2 * air > space) return from + (space - size) / 2 - at;
    if (at < from + air) return from + air - at;
    if (at + size > from + space - air) return from + space - air - (at + size);
    return 0;
  };
  return { z: v.z, x: v.x + axis(b.x, b.w, room.x, room.w), y: v.y + axis(b.y, b.h, room.y, room.h) };
}

/** The box around several boxes. */
export function around(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) return null;
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    w: Math.max(...boxes.map((b) => b.x + b.w)) - x,
    h: Math.max(...boxes.map((b) => b.y + b.h)) - y,
  };
}

export type Way = "left" | "right" | "up" | "down";

/**
 * The next box from `from` in a direction, for the arrow keys: near counts, and staying in the same row or
 * column counts more.
 */
export function nextTo<T extends Box>(from: Box, all: readonly T[], way: Way): T | undefined {
  const across = way === "left" || way === "right";
  const sign = way === "right" || way === "down" ? 1 : -1;
  const cx = from.x + from.w / 2;
  const cy = from.y + from.h / 2;
  let best: { box: T; cost: number } | undefined;
  for (const box of all) {
    const dx = box.x + box.w / 2 - cx;
    const dy = box.y + box.h / 2 - cy;
    const ahead = (across ? dx : dy) * sign;
    if (ahead < 1) continue;
    // boxes that share the row (or column) are beside each other even when their middles differ
    const apart = across
      ? Math.max(0, Math.abs(dy) - (box.h + from.h) / 2 + 1)
      : Math.max(0, Math.abs(dx) - (box.w + from.w) / 2 + 1);
    const cost = ahead + apart * 3 + Math.abs(across ? dy : dx) * 0.4;
    if (!best || cost < best.cost) best = { box, cost };
  }
  return best?.box;
}
