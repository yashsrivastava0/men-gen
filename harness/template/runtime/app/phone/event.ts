/** What `phone.calendar.add` is given. Both calendar files (phone and web) read the two moments the same way. */
export interface CalendarEvent { title: string; start: string; end: string; notes?: string }

export function timesOf(event: CalendarEvent): { start: Date; end: Date } | null {
  const start = new Date(event.start);
  const end = new Date(event.end);
  return Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start ? null : { start, end };
}
