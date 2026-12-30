/** Web stand-in: a browser has no face or finger to read, so the check passes unless a test or the demo panel refuses it. */
import { no, permission, safely, yes } from './types';

const asked = permission('biometrics', async () => 'granted', async () => 'granted');
export const biometrics = {
  ...asked,
  check: (_reason: string) => safely<null>(async () => {
    const may = await asked.status();
    return may === 'granted' || may === 'not_asked' ? yes(null) : no('not_allowed');
  }),
};
