/** A number of which there are few to choose from ("1 to 6", "10 to 60, in steps of 5"): it is stepped, not typed. */
const MOST_STEPS = 24;

export interface NumberRange { min: number; max: number; step: number }

/** The ends and the step that the words of a limit name: "10 to 60, in steps of 5". */
export function rangeOf(limits: string): NumberRange | null {
  const ends = /(?:^|[^\d.,])(\d{1,7})\s*(?:to|-|–|—|up to)\s*(\d{1,7})(?![\d.,]*\d)/i.exec(limits);
  if (!ends) return null;
  const [min, max] = [Number(ends[1]), Number(ends[2])];
  return max > min ? { min, max, step: Number(/steps? of (\d{1,3})/i.exec(limits)?.[1] ?? 1) || 1 } : null;
}

export function shortRange(type: string, limits: string): NumberRange | null {
  const range = /^whole[ _-]?number$/i.test(type) ? rangeOf(limits) : null;
  return range && (range.max - range.min) / range.step <= MOST_STEPS ? range : null;
}
