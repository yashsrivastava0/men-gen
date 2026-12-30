/** Plain dates as text `YYYY-MM-DD`. Reckoned in UTC only, so no time zone can move a day (design 3.2, the clock, rule 5). */
export interface Month { year: number; month: number /* 1 to 12 */ }

const two = (n: number) => String(n).padStart(2, '0');
export const dayText = (year: number, month: number, day: number): string => `${String(year).padStart(4, '0')}-${two(month)}-${two(day)}`;

export function monthOf(day: string): Month {
  const [year = 2000, month = 1] = day.split('-').map(Number);
  return { year, month };
}

export function moveMonth({ year, month }: Month, by: number): Month {
  const all = year * 12 + (month - 1) + by;
  return { year: Math.floor(all / 12), month: (((all % 12) + 12) % 12) + 1 };
}

/** The days of a month in weeks; null: a place outside the month. `firstDay` 1 is Monday, 0 is Sunday. */
export function weeksOf({ year, month }: Month, firstDay: number): (string | null)[][] {
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const before = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() - firstDay + 7) % 7;
  const places: (string | null)[] = Array.from({ length: before }, () => null);
  for (let day = 1; day <= count; day += 1) places.push(dayText(year, month, day));
  while (places.length % 7 !== 0) places.push(null);
  return Array.from({ length: places.length / 7 }, (_, week) => places.slice(week * 7, week * 7 + 7));
}

const formatted = (day: string, language: string | undefined, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));

export const monthName = ({ year, month }: Month, language?: string) => formatted(dayText(year, month, 1), language, { month: 'long', year: 'numeric' });
export const longDay = (day: string, language?: string) => formatted(day, language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
/** 2024-01-07 was a Sunday. */
export const weekdayNames = (firstDay: number, language?: string): string[] =>
  Array.from({ length: 7 }, (_, n) => formatted(dayText(2024, 1, 7 + ((firstDay + n) % 7)), language, { weekday: 'short' }));
