/** Pictures and files: kept under an ID nobody can guess, never under the user's file name. sharp turns and strips pictures. */
import { existsSync, mkdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { newId, randomKey } from '../ids';
import type { Row } from '../store/contract';

const TYPES: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.pdf': 'application/pdf' };
export const MAX_BYTES = 10 * 1024 * 1024;

export interface Files { take(bytes: Uint8Array, type: string): Promise<Row | null>; read(id: string, row: Row | null): Promise<{ bytes: Uint8Array<ArrayBuffer>; type: string } | null> }
export function createFiles(folder: string, demoPictures: string): Files {
  const kept = new Map<string, Uint8Array>(); // without a folder files live as long as the process
  return {
    async take(bytes, type) {
      if (!Object.values(TYPES).includes(type) || bytes.length > MAX_BYTES || !bytes.length) return null;
      let data: Uint8Array = bytes;
      if (type.startsWith('image/') && type !== 'image/gif') {
        const { default: sharp } = await import('sharp');
        try { data = await sharp(bytes).rotate().resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true }).toBuffer(); }
        catch { return null; } // not a picture: the caller answers not_valid
      }
      const id = `${newId('file')}${randomKey(12)}`;
      if (folder) { mkdirSync(folder, { recursive: true }); await writeFile(join(folder, id), data); } else kept.set(id, data);
      return { id, type, size: data.length };
    },
    async read(id, row) {
      const name = basename(id);
      if (row) { const b = kept.get(name) ?? (folder && existsSync(join(folder, name)) ? await readFile(join(folder, name)) : null); return b ? { bytes: new Uint8Array(b), type: String(row.type) } : null; }
      const type = TYPES[extname(name).toLowerCase()], path = join(demoPictures, name);
      return type && demoPictures && existsSync(path) ? { bytes: new Uint8Array(await readFile(path)), type } : null;
    },
  };
}
