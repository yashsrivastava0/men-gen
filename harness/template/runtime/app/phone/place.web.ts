/** Web stand-in: one fixed demo place, so pictures and tests are always the same. */
import { no, permission, safely, yes } from './types';
import type { Permission } from './types';

export interface Place { lat: number; lng: number }
let state: Permission = 'not_asked';
const asked = permission('location', async () => state, async () => (state = 'granted'));
export const location = {
  ...asked,
  where: () => safely<Place>(async () => ((await asked.status()) === 'granted' ? yes({ lat: 52.52, lng: 13.405 }) : no('not_allowed'))),
};
