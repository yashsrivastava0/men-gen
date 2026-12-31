/** Web stand-in: the event is saved as a calendar file (.ics), which the browser hands to the computer's calendar. */
import { timesOf, type CalendarEvent } from './event';
import { no, permission, safely, yes } from './types';
import type { Permission } from './types';

let state: Permission = 'not_asked';
const asked = permission('calendar', async () => state, async () => (state = 'granted'));

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
const words = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');

export function icsOf(event: CalendarEvent): string | null {
  const at = timesOf(event);
  return at && [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mobigen//app//EN', 'BEGIN:VEVENT',
    `UID:${stamp(at.start)}-${Math.random().toString(36).slice(2)}@app`, `DTSTAMP:${stamp(at.start)}`,
    `DTSTART:${stamp(at.start)}`, `DTEND:${stamp(at.end)}`, `SUMMARY:${words(event.title)}`,
    ...(event.notes ? [`DESCRIPTION:${words(event.notes)}`] : []), 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export const calendar = {
  ...asked,
  add: (event: CalendarEvent) => safely<null>(async () => {
    const may = await asked.status();
    if (may === 'denied' || may === 'blocked') return no('not_allowed');
    const file = icsOf(event);
    if (!file) return no('failed', 'start and end are moments');
    const link = document.createElement('a');
    link.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(file)}`;
    link.download = `${event.title.replace(/[\\/:;,*?"<>|]/g, '').trim() || 'event'}.ics`;
    link.click();
    return yes(null);
  }),
};
