/** Abilities with no library in the template. They answer `not_available`; capabilities.json says "missing". */
import { no, permission } from './types';
import type { PhoneResult } from './types';

const nothing = async (): Promise<PhoneResult<never>> => no('not_available');
const never = (ability: string) => permission(ability, async () => 'unavailable', async () => 'unavailable');

export const calendar = {
  ...never('calendar'),
  add: (_event: { title: string; start: string; end: string; notes?: string }): Promise<PhoneResult<never>> => nothing(),
};
export const biometrics = { ...never('biometrics'), check: (_reason: string): Promise<PhoneResult<never>> => nothing() };
export const awake = { on: (): Promise<PhoneResult<never>> => nothing(), off: (): Promise<PhoneResult<never>> => nothing() };
