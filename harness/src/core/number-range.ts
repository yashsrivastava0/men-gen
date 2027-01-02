/** A number of which there are few to choose from ("1 to 6", "10 to 60, in steps of 5"): it is stepped, not typed. */
const MOST_STEPS = 24;

export interface NumberRange { min: number; max: number; step: number }

export function shortRange(type: string, limits: string): NumberRange | null {
  if (!/^whole[ _-]?number$/i.test(type)) return null;
  const ends = /(?:^|[^\d.,])(\d{1,4})\s*(?:to|-|–|—|up to)\s*(\d{1,4})(?![\d.,]*\d)/i.exec(limits);
  if (!ends) return null;
  const [min, max] = [Number(ends[1]), Number(ends[2])];
  const step = Number(/steps? of (\d{1,3})/i.exec(limits)?.[1] ?? 1) || 1;
  return max > min && (max - min) / step <= MOST_STEPS ? { min, max, step } : null;
}
