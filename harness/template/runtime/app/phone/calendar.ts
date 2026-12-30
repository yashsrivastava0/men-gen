/** The phone's calendar: its own "new event" sheet, so the user sees the event and saves it themselves. */
import { createEventInCalendarAsync, getCalendarPermissionsAsync, requestCalendarPermissionsAsync } from 'expo-calendar/legacy';
import { timesOf, type CalendarEvent } from './event';
import { no, permission, permissionOf, safely, yes } from './types';

const asked = permission('calendar', async () => permissionOf(await getCalendarPermissionsAsync()), async () => permissionOf(await requestCalendarPermissionsAsync()));
export const calendar = {
  ...asked,
  add: (event: CalendarEvent) => safely<null>(async () => {
    const at = timesOf(event);
    if (!at) return no('failed', 'start and end are moments');
    const may = await asked.status();
    if (may === 'denied' || may === 'blocked') return no('not_allowed');
    const answer = await createEventInCalendarAsync({ title: event.title, startDate: at.start, endDate: at.end, ...(event.notes ? { notes: event.notes } : {}) });
    return answer.action === 'canceled' ? no('cancelled') : yes(null); // Android never says which
  }),
};
