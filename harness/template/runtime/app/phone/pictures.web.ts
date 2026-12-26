/** Web stand-in for camera and photos: the browser's own file choice. */
import { permission, safely } from './types';
import type { Picked } from './types';
import { chooseFile } from './web-file';

const cameraAsk = permission('camera', async () => 'granted', async () => 'granted');
export const camera = {
  ...cameraAsk,
  take: () => safely<Picked>(async () => {
    if ((await cameraAsk.status()) !== 'granted') return { ok: false, code: 'not_allowed', value: null };
    return chooseFile('image/*', true);
  }),
};
export const photos = {
  ...permission('photos', async () => 'granted', async () => 'granted'),
  pick: () => safely<Picked>(() => chooseFile('image/*', false)),
};
