/** Keeps the screen from sleeping (a recipe, a ticket at the door). In a browser this needs its wake lock. */
import { activateKeepAwakeAsync, deactivateKeepAwake, isAvailableAsync } from 'expo-keep-awake';
import { no, safely, yes } from './types';

const TAG = 'app';
export const awake = {
  on: () => safely<null>(async () => {
    if (!(await isAvailableAsync())) return no('not_available');
    await activateKeepAwakeAsync(TAG);
    return yes(null);
  }),
  off: () => safely<null>(async () => {
    await deactivateKeepAwake(TAG);
    return yes(null);
  }),
};
