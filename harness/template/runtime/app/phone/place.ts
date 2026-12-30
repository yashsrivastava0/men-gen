/** Where the phone is. */
import * as Location from 'expo-location';
import { no, permission, permissionOf, safely, yes } from './types';

export interface Place { lat: number; lng: number }
const asked = permission('location',
  async () => permissionOf(await Location.getForegroundPermissionsAsync()),
  async () => permissionOf(await Location.requestForegroundPermissionsAsync()));
export const location = {
  ...asked,
  where: () => safely<Place>(async () => {
    if ((await asked.status()) !== 'granted') return no('not_allowed');
    const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return yes({ lat: p.coords.latitude, lng: p.coords.longitude });
  }),
};
