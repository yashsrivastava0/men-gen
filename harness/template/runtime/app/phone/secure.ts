/** Small secrets on the phone, in its safe store. */
import * as SecureStore from 'expo-secure-store';
import { safely, yes } from './types';

export const secure = {
  get: (key: string) => safely<string | null>(async () => yes(await SecureStore.getItemAsync(key))),
  set: (key: string, value: string) => safely<null>(async () => {
    await SecureStore.setItemAsync(key, value);
    return yes(null);
  }),
  remove: (key: string) => safely<null>(async () => {
    await SecureStore.deleteItemAsync(key);
    return yes(null);
  }),
};
