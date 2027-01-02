/** Money, dates, times and numbers as text. Everything it needs comes in, so the same input gives the same text. */
export interface Money { amount: number; currency: string }
export interface FormatSettings {
  language: () => string;
  country: string | null;
  currency: string | null;
  zone: () => string;
  today: () => string; // plain date
}

const at = (day: string) => new Date(`${day}T12:00:00Z`); // noon UTC, shown in UTC: a plain date never slips a day
const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000);

export function createFormat(s: FormatSettings) {
  const locale = () => {
    const l = s.language();
    return l.includes('-') || !s.country ? l : `${l}-${s.country}`;
  };
  const date = (value: Date, o: Intl.DateTimeFormatOptions) => {
    try {
      return new Intl.DateTimeFormat(locale(), o).format(value);
    } catch {
      return new Intl.DateTimeFormat('en', o).format(value);
    }
  };
  const decimals = (currency: string) =>
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const dayOfMoment = (moment: string) => {
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: s.zone(), year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(moment));
    const part = (t: string) => p.find((x) => x.type === t)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };

  const format = {
    /** a whole number of the smallest unit: 1250 with EUR is 12.50 */
    money(value: Money | number | null | undefined, currency?: string): string {
      if (value === null || value === undefined) return '';
      const amount = typeof value === 'number' ? value : value.amount;
      const code = (typeof value === 'number' ? currency : value.currency) ?? s.currency;
      if (!code) return format.number(amount);
      return new Intl.NumberFormat(locale(), { style: 'currency', currency: code }).format(amount / 10 ** decimals(code));
    },
    /** like `money`, without the zeros of a whole amount: 16000 is 160, 1250 is 12.50 */
    price(value: Money | number | null | undefined, currency?: string): string {
      if (value === null || value === undefined) return '';
      const amount = typeof value === 'number' ? value : value.amount;
      const code = (typeof value === 'number' ? currency : value.currency) ?? s.currency;
      if (!code) return format.number(amount);
      const unit = 10 ** decimals(code);
      if (amount % unit !== 0) return format.money(value, currency);
      return new Intl.NumberFormat(locale(), { style: 'currency', currency: code, minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount / unit);
    },
    number(value: number | null | undefined, digits?: number): string {
      if (value === null || value === undefined) return '';
      const o = digits === undefined ? {} : { minimumFractionDigits: digits, maximumFractionDigits: digits };
      return new Intl.NumberFormat(locale(), o).format(value);
    },
    /** a plain date: "Monday, 14 June"; the year only when it is not this year */
    day(day: string | null | undefined, style: 'long' | 'short' = 'long'): string {
      if (!day) return '';
      const year = day.slice(0, 4) === s.today().slice(0, 4) ? undefined : ('numeric' as const);
      const o: Intl.DateTimeFormatOptions = style === 'long'
        ? { weekday: 'long', day: 'numeric', month: 'long' }
        : { day: 'numeric', month: 'short' };
      return date(at(day.slice(0, 10)), { ...o, ...(year ? { year } : {}), timeZone: 'UTC' });
    },
    /** "today", "tomorrow", "yesterday" within a day, else the date */
    relativeDay(day: string | null | undefined): string {
      if (!day) return '';
      const away = daysBetween(s.today(), day.slice(0, 10));
      if (Math.abs(away) > 1) return format.day(day);
      return new Intl.RelativeTimeFormat(locale(), { numeric: 'auto' }).format(away, 'day');
    },
    /** a clock time `18:40`, or the time of a moment in the phone's zone */
    time(value: string | null | undefined): string {
      if (!value) return '';
      const plain = /^\d{2}:\d{2}/.test(value);
      const d = new Date(plain ? `2000-01-01T${value.slice(0, 5)}:00Z` : value);
      return date(d, { hour: 'numeric', minute: '2-digit', timeZone: plain ? 'UTC' : s.zone() });
    },
    /** day and time of a moment in the phone's zone */
    moment(value: string | null | undefined): string {
      return value ? `${format.relativeDay(dayOfMoment(value))}, ${format.time(value)}` : '';
    },
    list(items: readonly string[], kind: 'and' | 'or' = 'and'): string {
      try {
        return new Intl.ListFormat(locale(), { type: kind === 'and' ? 'conjunction' : 'disjunction' }).format(items);
      } catch {
        return items.join(', ');
      }
    },
    /** letters as a person counts them, the same on phone, server and database */
    length: (text: string) => [...text.normalize('NFC')].length,
  };
  return format;
}
