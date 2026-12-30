/** Web stand-in: messages stand in the inbox and the demo panel, so there is nothing to send here. */
import { permission, yes } from './types';
import type { PhoneResult } from './types';

let allowed = false;
const asked = permission('push_remote', async () => (allowed ? 'granted' : 'not_asked'), async () => {
  allowed = true;
  return 'granted';
});
let n = 0;
export const push_remote = { ...asked, token: async (): Promise<PhoneResult<string>> => yes('demo-browser') };
export const push_local = {
  ...asked,
  later: async (_m: { title: string; text: string; seconds: number; data?: Record<string, unknown> }): Promise<PhoneResult<string>> => yes(`local-${++n}`),
  cancel: async (_id: string): Promise<PhoneResult> => yes(null),
};
export const onNotificationTouch = (_fn: (data: Record<string, unknown>) => void): (() => void) => () => undefined;
