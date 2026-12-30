/** `phone`: every ability of the phone, one file each. Each answers a Result; `ask()` shows the phone's question. */
import { awake } from './awake';
import { biometrics } from './biometrics';
import { calendar } from './calendar';
import { files } from './files';
import { push_local, push_remote } from './notifications';
import { clipboard, haptics, open, share } from './outside';
import { camera, photos } from './pictures';
import { location } from './place';
import { secure } from './secure';

export const phone = {
  push_remote, push_local, camera, photos, files, share, clipboard, haptics, open, location, calendar, biometrics, secure, awake,
};
export type { Permission, PhoneCode, PhoneResult, Picked } from './types';
export type { CalendarEvent } from './event';
