/** The owner's own files: pictures to learn from, taste rules, ready assets with their licence (design 2.1). */
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { z } from 'zod';
import type { AssetRecord, IntakeItem } from '../contracts/index.ts';
import { appPath, exists, listFiles, messageOf, sha256File } from '../core/index.ts';
import { item } from './checks/item.ts';

const KINDS = ['lottie', 'sound', 'icon', 'illustration', 'font', 'logo', 'photo'] as const;
const entry = z.looseObject({
  id: z.string().regex(/^ast_[A-Za-z0-9_]+$/), file: z.string(), kind: z.enum(KINDS), title: z.string(), source: z.string().default('owner'),
  licence: z.string().default(''), may_ship: z.enum(['yes', 'no', 'unknown']).default('unknown'),
});
const manifestSchema = z.union([z.array(entry), z.looseObject({ assets: z.array(entry) }).transform((m) => m.assets)]);

export interface OwnerInputs { assets: Record<string, AssetRecord>; pictures: string[]; taste: boolean; items: IntakeItem[] }

export async function readInputs(dir: string | undefined): Promise<OwnerInputs> {
  const none: OwnerInputs = { assets: {}, pictures: [], taste: false, items: [] };
  if (!dir || !(await exists(dir))) return none;
  const files = await listFiles(dir);
  const pictures = files.filter((f) => !f.startsWith('assets/') && /^\.(png|jpe?g|webp|gif|mp4|mov)$/i.test(extname(f)));
  const refused: string[] = [];
  const assets: Record<string, AssetRecord> = {};
  if (files.includes('manifest.json')) {
    try {
      for (const a of manifestSchema.parse(JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')))) {
        const file = appPath(a.file);
        if (!files.includes(file)) refused.push(`${a.id}: ${a.file} is not in the folder`);
        else if (a.may_ship !== 'yes') refused.push(`${a.id} ${a.title}: may_ship is ${a.may_ship}`);
        else assets[a.id] = { file, kind: a.kind, title: a.title, source: a.source, licence: a.licence, may_ship: 'yes', sha256: await sha256File(join(dir, file)) };
      }
    } catch (error) {
      refused.push(`manifest.json: ${messageOf(error).slice(0, 200)}`);
    }
  }
  const listed = new Set(Object.values(assets).map((a) => a.file));
  if (!files.includes('manifest.json')) refused.push(...files.filter((f) => f.startsWith('assets/') && !listed.has(f)).map((f) => `${f}: no manifest.json says that it may ship`));
  return {
    assets, pictures, taste: files.includes('taste.md'),
    items: [item('assets', 'warn', refused, 'These files of yours do not go into the app.', 'Say may_ship "yes" and the licence in manifest.json.', 'Every asset may go into the app.')],
  };
}
