/** Calendar, biometrics and keep-awake on a phone: what each library is asked, and what the app hears back. */
import * as Calendar from 'expo-calendar/legacy';
import * as KeepAwake from 'expo-keep-awake';
import * as LocalAuthentication from 'expo-local-authentication';
import { phone } from '../../../../template/runtime/app/phone';
import { clearForced, forcePermission } from '../../../../template/runtime/app/phone/types';

jest.mock('expo-calendar/legacy', () => ({
  createEventInCalendarAsync: jest.fn(async () => ({ action: 'saved', id: 'e1' })),
  getCalendarPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true, status: 'undetermined' })),
  requestCalendarPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true, status: 'granted' })),
}));
jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true), isEnrolledAsync: jest.fn(async () => true),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => {}), deactivateKeepAwake: jest.fn(async () => {}), isAvailableAsync: jest.fn(async () => true) }));
jest.mock('expo-sqlite/kv-store', () => ({}));

beforeEach(() => { jest.clearAllMocks(); clearForced(); });
const event = { title: 'Table for two', start: '2027-04-20T17:00:00Z', end: '2027-04-20T19:00:00Z', notes: 'by the window' };

it('an event is put into the phone\'s own calendar sheet; closing it is not an error of the app', async () => {
  expect(await phone.calendar.status()).toBe('not_asked');
  expect(await phone.calendar.ask()).toBe('granted');
  expect(await phone.calendar.add(event)).toEqual({ ok: true, value: null });
  expect(Calendar.createEventInCalendarAsync).toHaveBeenCalledWith({ title: 'Table for two', startDate: new Date(event.start), endDate: new Date(event.end), notes: 'by the window' });
  (Calendar.createEventInCalendarAsync as jest.Mock).mockResolvedValueOnce({ action: 'canceled', id: null });
  expect(await phone.calendar.add(event)).toMatchObject({ ok: false, code: 'cancelled' });
  forcePermission('calendar', 'denied');
  expect(await phone.calendar.add(event)).toMatchObject({ ok: false, code: 'not_allowed' });
  expect(await phone.calendar.add({ ...event, start: 'tomorrow' })).toMatchObject({ ok: false });
});

it('a face or a finger is asked for, and a phone without one says it is not available', async () => {
  expect(await phone.biometrics.check('Open your vouchers')).toEqual({ ok: true, value: null });
  expect(LocalAuthentication.authenticateAsync).toHaveBeenCalledWith({ promptMessage: 'Open your vouchers' });
  (LocalAuthentication.authenticateAsync as jest.Mock).mockResolvedValueOnce({ success: false, error: 'user_cancel' });
  expect(await phone.biometrics.check('again')).toMatchObject({ ok: false, code: 'cancelled' });
  (LocalAuthentication.authenticateAsync as jest.Mock).mockResolvedValueOnce({ success: false, error: 'authentication_failed' });
  expect(await phone.biometrics.check('again')).toMatchObject({ ok: false, code: 'not_allowed' });
  (LocalAuthentication.isEnrolledAsync as jest.Mock).mockResolvedValueOnce(false);
  expect(await phone.biometrics.status()).toBe('unavailable');
  (LocalAuthentication.hasHardwareAsync as jest.Mock).mockResolvedValueOnce(false);
  expect(await phone.biometrics.check('again')).toMatchObject({ ok: false, code: 'not_available' });
});

it('the screen is held awake and let go', async () => {
  expect(await phone.awake.on()).toEqual({ ok: true, value: null });
  expect(KeepAwake.activateKeepAwakeAsync).toHaveBeenCalledWith('app');
  expect(await phone.awake.off()).toEqual({ ok: true, value: null });
  expect(KeepAwake.deactivateKeepAwake).toHaveBeenCalledWith('app');
});
