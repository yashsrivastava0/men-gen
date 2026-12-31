/** A file picked on the phone is a `file://` address only this phone can read. Its bytes go with the call as a `data:` address, which the server keeps. */
import { File } from 'expo-file-system';

const TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', pdf: 'application/pdf' };

export async function localData(uri: string): Promise<string> {
  const file = new File(uri);
  const type = TYPES[uri.split('.').pop()?.toLowerCase() ?? ''] ?? (file.type || 'application/octet-stream');
  return `data:${type.split(';')[0]};base64,${await file.base64()}`;
}
