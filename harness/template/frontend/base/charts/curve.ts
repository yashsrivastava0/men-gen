/** A smooth path through points from left to right that never swings past them (monotone cubic, Fritsch–Carlson). */
export interface Point { x: number; y: number }

const at = (n: number) => Math.round(n * 100) / 100;

export function curveThrough(points: Point[]): string {
  const [first] = points;
  if (!first) return '';
  const steps = points.slice(1).map((to, i) => ({ from: points[i]!, to, rise: (to.y - points[i]!.y) / (to.x - points[i]!.x || 1) }));
  const lean = points.map((_, i) => {
    const before = steps[i - 1]?.rise;
    const after = steps[i]?.rise;
    if (before === undefined || after === undefined) return before ?? after ?? 0;
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  steps.forEach(({ rise }, i) => {
    if (rise === 0) { lean[i] = 0; lean[i + 1] = 0; return; }
    const far = Math.hypot(lean[i]! / rise, lean[i + 1]! / rise);
    if (far > 3) { lean[i] = (3 * lean[i]!) / far; lean[i + 1] = (3 * lean[i + 1]!) / far; }
  });
  return steps.reduce((path, { from, to }, i) => {
    const third = (to.x - from.x) / 3;
    return `${path} C${at(from.x + third)} ${at(from.y + lean[i]! * third)} ${at(to.x - third)} ${at(to.y - lean[i + 1]! * third)} ${at(to.x)} ${at(to.y)}`;
  }, `M${at(first.x)} ${at(first.y)}`);
}
