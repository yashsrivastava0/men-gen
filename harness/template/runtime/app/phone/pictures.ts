/** Camera and photo picker on the phone. The web has pictures.web.ts. */
import * as ImagePicker from 'expo-image-picker';
import { no, permission, permissionOf, safely, yes } from './types';
import type { Picked, PhoneResult } from './types';

function picked(r: ImagePicker.ImagePickerResult): PhoneResult<Picked> {
  const a = r.canceled ? undefined : r.assets[0];
  if (!a) return no('cancelled');
  return yes({
    uri: a.uri, name: a.fileName ?? 'picture.jpg', type: a.mimeType ?? 'image/jpeg', width: a.width, height: a.height,
    ...(a.fileSize ? { size: a.fileSize } : {}),
  });
}
const cameraAsk = permission('camera',
  async () => permissionOf(await ImagePicker.getCameraPermissionsAsync()),
  async () => permissionOf(await ImagePicker.requestCameraPermissionsAsync()));

export const camera = {
  ...cameraAsk,
  take: () => safely<Picked>(async () => {
    if ((await cameraAsk.status()) !== 'granted') return no('not_allowed');
    return picked(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 }));
  }),
};
/** The system's picker hands over only the chosen picture, so it needs no permission. */
export const photos = {
  ...permission('photos', async () => 'granted', async () => 'granted'),
  pick: () => safely<Picked>(async () => picked(await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 }))),
};
