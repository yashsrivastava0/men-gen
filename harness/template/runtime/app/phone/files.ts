/** Choosing a file on the phone. */
import * as DocumentPicker from 'expo-document-picker';
import { no, safely, yes } from './types';
import type { Picked } from './types';

export const files = {
  pick: (types: string[] = ['*/*']) => safely<Picked>(async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true });
    const a = r.canceled ? undefined : r.assets[0];
    if (!a) return no('cancelled');
    return yes({ uri: a.uri, name: a.name, type: a.mimeType ?? 'application/octet-stream', ...(a.size ? { size: a.size } : {}) });
  }),
};
