/** Face or finger, checked by the phone itself. The app never sees what was scanned. */
import { authenticateAsync, hasHardwareAsync, isEnrolledAsync } from 'expo-local-authentication';
import { no, permission, safely, yes } from './types';
import type { Permission } from './types';

const ready = async (): Promise<Permission> => ((await hasHardwareAsync()) && (await isEnrolledAsync()) ? 'granted' : 'unavailable');
const asked = permission('biometrics', ready, ready);
const LEFT = new Set(['user_cancel', 'system_cancel', 'app_cancel', 'user_fallback']);
const NONE = new Set(['not_enrolled', 'not_available', 'passcode_not_set']);

export const biometrics = {
  ...asked,
  /** `reason` is what the phone shows while it asks. */
  check: (reason: string) => safely<null>(async () => {
    const may = await asked.status();
    if (may === 'unavailable') return no('not_available');
    if (may === 'denied' || may === 'blocked') return no('not_allowed');
    const answer = await authenticateAsync({ promptMessage: reason });
    if (answer.success) return yes(null);
    return no(LEFT.has(answer.error) ? 'cancelled' : NONE.has(answer.error) ? 'not_available' : 'not_allowed', answer.error);
  }),
};
