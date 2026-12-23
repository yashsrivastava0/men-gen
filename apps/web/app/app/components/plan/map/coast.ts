import type { Box } from "./layout";

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The outline of a piece of land made of rows that lie under each other and start at the same left edge:
 * straight on the left, with a step on the right wherever one row is longer than the next. All corners are
 * round, the inner ones too. `out` moves the line outwards, for the lines in the water along the coast.
 */
export function coast(rows: readonly Box[], radius: number, out = 0): string {
  const first = rows[0];
  const last = rows.at(-1);
  if (!first || !last) return "";
  const left = first.x - out;
  // the right side from top to bottom: rows of the same length are one
  const steps: { right: number; top: number; bottom: number }[] = [];
  for (const row of rows) {
    const right = row.x + row.w + out;
    const before = steps.at(-1);
    if (before && Math.abs(before.right - right) < 2) {
      before.right = Math.max(before.right, right);
      before.bottom = row.y + row.h + out;
    } else {
      // where two rows meet, the longer one keeps its full height
      let top = row.y - out;
      if (before) {
        if (right > before.right) before.bottom = top;
        else top = before.bottom;
      }
      steps.push({ right, top, bottom: row.y + row.h + out });
    }
  }
  const points: [number, number][] = [[left, first.y - out]];
  for (const s of steps) points.push([s.right, s.top], [s.right, s.bottom]);
  points.push([left, last.y + last.h + out]);
  return rounded(points, radius + out);
}

/** A closed line through right-angled corners, each one round. */
function rounded(points: readonly [number, number][], radius: number): string {
  const n = points.length;
  let path = "";
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n] as [number, number];
    const b = points[(i + 1) % n] as [number, number];
    const before = Math.abs(p[0] - a[0]) + Math.abs(p[1] - a[1]);
    const after = Math.abs(b[0] - p[0]) + Math.abs(b[1] - p[1]);
    const r = Math.min(radius, before / 2, after / 2);
    const from = [
      p[0] + (Math.sign(a[0] - p[0]) || 0) * r,
      p[1] + (Math.sign(a[1] - p[1]) || 0) * r,
    ] as const;
    const to = [p[0] + (Math.sign(b[0] - p[0]) || 0) * r, p[1] + (Math.sign(b[1] - p[1]) || 0) * r] as const;
    path += `${i === 0 ? "M" : "L"}${r1(from[0])} ${r1(from[1])}Q${r1(p[0])} ${r1(p[1])} ${r1(to[0])} ${r1(to[1])}`;
  });
  return `${path}Z`;
}
