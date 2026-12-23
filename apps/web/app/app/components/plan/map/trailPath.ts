import type { Box } from "./layout";

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The way of a journey as one curve per hop, from the upper edge of a screen to that of the next. A hop
 * bows up like a throw, so it does not lie on the names beside it; the way back between the same two
 * screens bows down, so both can be seen.
 */
export function hops(boxes: readonly Box[]): string[] {
  const out: string[] = [];
  const gone = new Set<string>();
  for (let i = 1; i < boxes.length; i++) {
    const a = boxes[i - 1] as Box;
    const b = boxes[i] as Box;
    const [x1, y1, x2, y2] = [a.x + a.w / 2, a.y, b.x + b.w / 2, b.y];
    const back = gone.has(`${x2},${y2}>${x1},${y1}`);
    gone.add(`${x1},${y1}>${x2},${y2}`);
    const far = Math.hypot(x2 - x1, y2 - y1);
    const bow = Math.min(far * 0.24, a.h * 0.36) * (back ? -1 : 1);
    // across the way, on the side that is up; for a way straight down, to the right
    const side = x2 >= x1 ? 1 : -1;
    const nx = ((y2 - y1) / far) * side;
    const ny = (-(x2 - x1) / far) * side;
    const cx = (x1 + x2) / 2 + nx * bow * 2;
    const cy = (y1 + y2) / 2 + ny * bow * 2;
    out.push(`M${r1(x1)} ${r1(y1)}Q${r1(cx)} ${r1(cy)} ${r1(x2)} ${r1(y2)}`);
  }
  return out;
}
