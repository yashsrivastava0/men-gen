/**
 * The owner's own files: pictures to learn from, taste rules, ready assets with their licence (design 2.1). All are copied to
 * builds/<app>/inputs/, where the generators look for assets and the workers for pictures. `files.json` there lists each with its hash.
 */
import { lstat, readFile, readdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { z } from 'zod';
import type { AssetRecord, IntakeItem } from '../contracts/index.ts';
import { appPath, canonicalJson, exists, messageOf, sha256, writeAtomic } from '../core/index.ts';
import { item } from './checks/item.ts';

const KINDS = ['lottie', 'sound', 'icon', 'illustration', 'font', 'logo', 'photo'] as const;
const entry = z.looseObject({
  id: z.string().regex(/^ast_[A-Za-z0-9_]+$/), file: z.string(), kind: z.enum(KINDS), title: z.string(), source: z.string().default('owner'),
  licence: z.string().default(''), may_ship: z.enum(['yes', 'no', 'unknown']).default('unknown'),
});
const manifestSchema = z.union([z.array(entry), z.looseObject({ assets: z.array(entry) }).transform((m) => m.assets)]);

const LIST = 'files.json';
const isPicture = (file: string) => !file.startsWith('assets/') && /^\.(png|jpe?g|webp|gif|mp4|mov)$/i.test(extname(file));

export interface Taste { always: string[]; never: string[] }
export interface OwnerInputs { assets: Record<string, AssetRecord>; pictures: string[]; taste: Taste; items: IntakeItem[] }

export async function readInputs(from: string | undefined, target: string, fileMax: number): Promise<OwnerInputs> {
  const none: OwnerInputs = { assets: {}, pictures: [], taste: { always: [], never: [] }, items: [] };
  // After a restart only the copy is there; it holds the same files.
  const dir = from && (await exists(from)) ? from : target;
  if (!(await exists(dir))) return none;
  const refused: string[] = [];
  const files = (await listed(dir, '', fileMax, refused)).filter((f) => f !== LIST).sort();
  const hashes: Record<string, string> = {};
  for (const file of files) {
    const bytes = await readFile(join(dir, file));
    hashes[file] = sha256(bytes);
    if (resolve(dir) !== resolve(target)) await writeAtomic(join(target, file), bytes);
  }
  const assets = await shippable(dir, hashes, refused);
  const pictures = files.filter((f) => isPicture(f) && !Object.values(assets).some((a) => a.file === f));
  const byFile = new Map(Object.entries(assets).map(([id, a]) => [a.file, id]));
  const use = (f: string) => byFile.get(f) ?? (f === 'taste.md' ? 'taste' : pictures.includes(f) ? 'picture' : 'other');
  if (files.length) await writeAtomic(join(target, LIST), canonicalJson(Object.fromEntries(files.map((f) => [f, { sha256: hashes[f], use: use(f) }]))));
  return {
    assets, pictures, taste: files.includes('taste.md') ? tasteOf(await readFile(join(dir, 'taste.md'), 'utf8')) : none.taste,
    items: [item('assets', 'warn', refused, 'These files of yours do not go into the app.', 'Say may_ship "yes" and the licence in manifest.json.', 'Every asset may go into the app.')],
  };
}

async function listed(dir: string, below: string, fileMax: number, refused: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const e of await readdir(join(dir, below), { withFileTypes: true })) {
    const path = below ? `${below}/${e.name}` : e.name;
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) found.push(...(await listed(dir, path, fileMax, refused)));
    else if (!e.isFile()) refused.push(`${path}: a link, not a file`);
    else if ((await lstat(join(dir, path))).size > fileMax) refused.push(`${path}: larger than ${fileMax} bytes`);
    else found.push(path);
  }
  return found;
}

async function shippable(dir: string, hashes: Record<string, string>, refused: string[]): Promise<Record<string, AssetRecord>> {
  const assets: Record<string, AssetRecord> = {};
  if (!hashes['manifest.json']) {
    refused.push(...Object.keys(hashes).filter((f) => f.startsWith('assets/')).map((f) => `${f}: no manifest.json says that it may ship`));
    return assets;
  }
  try {
    for (const a of manifestSchema.parse(JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')))) {
      const file = appPath(a.file);
      const hash = hashes[file];
      if (!hash) refused.push(`${a.id}: ${a.file} is not in the folder`);
      else if (assets[a.id]) refused.push(`${a.id}: the ID stands twice`);
      else if (a.may_ship !== 'yes') refused.push(`${a.id} ${a.title}: may_ship is ${a.may_ship}`);
      else assets[a.id] = { file, kind: a.kind, title: a.title, source: a.source, licence: a.licence, may_ship: 'yes', sha256: hash };
    }
  } catch (error) {
    refused.push(`manifest.json: ${messageOf(error).slice(0, 200)}`);
  }
  return assets;
}

/** Lines under a heading with "never" (or beginning with it) forbid; all others ask for something. */
export function tasteOf(text: string): Taste {
  const taste: Taste = { always: [], never: [] };
  let under: keyof Taste = 'always';
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (/^#/.test(line) || /^(always|never):?$/i.test(line)) { under = /never/i.test(line) ? 'never' : 'always'; continue; }
    const rule = line.replace(/^([-*]|\d+\.)\s+/, '');
    if (rule) taste[/^never\b/i.test(rule) ? 'never' : under].push(rule);
  }
  return taste;
}
