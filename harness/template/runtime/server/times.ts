/** Dates and moments as text (design 3.6, rule 10): moment `2027-01-05T18:40:00Z`, date `2027-01-05`, clock time `18:40`. */
const DAY = 86_400_000;

export const toMoment = (ms: number): string => `${new Date(Math.floor(ms / 1000) * 1000).toISOString().slice(0, 19)}Z`;
export const toMs = (moment: string): number => Date.parse(moment);

export function normalMoment(text: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(text) || !isDate(text.slice(0, 10))) return null;
  const ms = Date.parse(text);
  return Number.isNaN(ms) ? null : toMoment(ms);
}
export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const ms = Date.parse(`${text}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === text;
}
export const isTime = (text: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(text);
export const addDays = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
export const addSeconds = (moment: string, seconds: number): string => toMoment(toMs(moment) + seconds * 1000);

/** The wall clock of a zone at a moment, as `2027-01-05T18:40`. */
function wall(ms: number, zone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(ms);
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return `${p('year').padStart(4, '0')}-${p('month')}-${p('day')}T${p('hour')}:${p('minute')}`;
}
export const dayIn = (moment: string, zone: string): string => wall(toMs(moment), zone).slice(0, 10);
export const timeIn = (moment: string, zone: string): string => wall(toMs(moment), zone).slice(11);
/** A time that summer time skips moves on; a doubled one is the first of the two. */
export function momentIn(day: string, time: string, zone: string): string {
  const asUtc = Date.parse(`${day}T${time}:00Z`);
  const offset = (ms: number) => Date.parse(`${wall(ms, zone)}:00Z`) - ms;
  const early = asUtc - Math.max(offset(asUtc - DAY), offset(asUtc + DAY));
  const late = asUtc - Math.min(offset(asUtc - DAY), offset(asUtc + DAY));
  const fits = [early, late].find((ms) => wall(ms, zone) === `${day}T${time}`);
  return toMoment(fits ?? late);
}
