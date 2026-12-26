/** Look faults code can judge from numbers a trial measured in the page (design 7.13). */
import type { Problem } from '../contracts/index.ts';
import { problem } from './deps.ts';

export interface Box { id: string; x: number; y: number; width: number; height: number; floats?: boolean; inside?: string[] } // floats: a sheet or toast

const channel = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
function light(hex: string): number {
  const h = hex.replace('#', '');
  const full = h.length < 6 ? [...h.slice(0, 3)].map((c) => c + c).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(full.slice(i, i + 2), 16))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const contrastProblems = (screen: string, texts: { id: string; colour: string; behind: string; large: boolean }[]): Problem[] => texts.flatMap((t) => {
  const got = contrast(t.colour, t.behind);
  const least = t.large ? 3 : 4.5;
  return got >= least ? [] : [problem('look.contrast', null, null, `${t.id} is hard to read: ${got.toFixed(2)} to 1. It needs ${least} to 1; use a stronger colour of the theme.`, { symbol: t.id, screen, expected: `${least} to 1`, got: `${got.toFixed(2)} to 1` })];
});
export const targetProblems = (screen: string, buttons: Box[], least = 44): Problem[] => buttons.filter((b) => Math.min(b.width, b.height) + 0.5 < least)
  .map((b) => problem('look.target', null, null, `${b.id} is ${Math.round(b.width)} by ${Math.round(b.height)} points. Make it at least ${least} by ${least}.`, { symbol: b.id, screen }));
export function overlapProblems(screen: string, boxes: Box[], slack = 1): Problem[] {
  return boxes.flatMap((a, i) => boxes.slice(i + 1).flatMap((b) => {
    if (a.floats || b.floats || a.inside?.includes(b.id) || b.inside?.includes(a.id)) return [];
    const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
    return w > slack && h > slack ? [problem('look.overlap', null, null, `${a.id} and ${b.id} lie over each other by ${Math.round(w)} by ${Math.round(h)} points. Give them room.`, { symbol: a.id, screen })] : [];
  }));
}
