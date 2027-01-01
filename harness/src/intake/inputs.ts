/**
 * The owner's own files: pictures to learn from, taste rules, ready assets with their licence (design 2.1). All are copied to
 * builds/<app>/inputs/, where the generators look for assets and the workers for pictures. `files.json` there lists each with
 * its hash. harness/inputs/ holds the defaults: the owner's taste rules replace them, and so do the owner's pictures (B12).
 * A screen recording is not copied: workers see pictures only, so a few frames of it are kept in `recording-frames/`.
 */
import { lstat, mkdir, readFile, readdir, rm, stat } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { z } from 'zod';
import type { AssetRecord, IntakeItem } from '../contracts/index.ts';
import { HARNESS_ROOT, appPath, canonicalJson, listFiles, messageOf, sha256, writeAtomic } from '../core/index.ts';
import { item } from './checks/item.ts';
import { cutFrames, type CutFrames } from './frames.ts';

const KINDS = ['lottie', 'sound', 'icon', 'illustration', 'font', 'logo', 'photo'] as const;
const entry = z.looseObject({
  id: z.string().regex(/^ast_[A-Za-z0-9_]+$/), file: z.string(), kind: z.enum(KINDS), title: z.string(), source: z.string().default('owner'),
  licence: z.string().default(''), may_ship: z.enum(['yes', 'no', 'unknown']).default('unknown'),
});
const manifestSchema = z.union([z.array(entry), z.looseObject({ assets: z.array(entry) }).transform((m) => m.assets)]);

const LIST = 'files.json';
const DEFAULTS = join(HARNESS_ROOT, 'inputs');
const TASTE = ['taste.md', 'taste.txt']; // the owner writes either; the default is .txt (no .md outside docs/)
const isFolder = (path: string) => stat(path).then((s) => s.isDirectory(), () => false);
const isPicture = (file: string) => !file.startsWith('assets/') && /^\.(png|jpe?g|webp|gif)$/i.test(extname(file));
const isRecording = (file: string) => !file.startsWith('assets/') && /^\.(mp4|mov)$/i.test(extname(file));
export const FRAMES = 'recording-frames/';
const RECORDING_MAX = 200_000_000; // far more than a file that goes into an app; it is read, never copied
const RECORDINGS_SEEN = 3;
const FRAMES_EACH = 4;
const FRAME_SIDE = 1568;

export interface Taste { always: string[]; never: string[] }
export interface OwnerInputs { assets: Record<string, AssetRecord>; pictures: string[]; taste: Taste; items: IntakeItem[] }

export async function readInputs(from: string | undefined, target: string, fileMax: number, defaults = DEFAULTS, cut: CutFrames = cutFrames): Promise<OwnerInputs> {
  const given = from !== undefined && (await isFolder(from));
  // a folder that was named and is not there is a mistake, never "nothing was given"
  const lost = from === undefined || given || resolve(from) === resolve(target) ? [] : [from];
  // After a restart only the copy is there; it holds the same files.
  const dir = given ? from : target;
  const refused: string[] = [];
  const unseen: string[] = []; // recordings nobody will see, each with the reason
  const found = (await isFolder(dir)) ? (await listed(dir, '', fileMax, refused, unseen)).filter((f) => f !== LIST).sort() : [];
  const recordings = found.filter(isRecording);
  const own = found.filter((f) => !isRecording(f) && !f.startsWith(FRAMES));
  // the frames of an earlier run stay only where there is nothing to cut them from again
  if (recordings.length || resolve(dir) !== resolve(target)) await rm(join(target, FRAMES), { recursive: true, force: true });
  for (const [i, file] of recordings.entries()) {
    if (i >= RECORDINGS_SEEN) { unseen.push(`${file}: only ${RECORDINGS_SEEN} recordings are looked at`); continue; }
    await mkdir(join(target, FRAMES), { recursive: true });
    await cut(join(dir, file), join(target, FRAMES, `${file.replaceAll('/', '-')}.`), FRAMES_EACH, FRAME_SIDE)
      .catch((error: unknown) => unseen.push(`${file}: ${messageOf(error)}`));
  }
  const frames = (await listFiles(join(target, FRAMES))).map((f) => `${FRAMES}${f}`);

  const bytes = new Map<string, Buffer>();
  for (const file of own) bytes.set(file, await readFile(join(dir, file)));
  const assets = await shippable(dir, Object.fromEntries([...bytes].map(([f, b]) => [f, sha256(b)])), refused);
  const reference = (f: string) => isPicture(f) && !Object.values(assets).some((a) => a.file === f);

  const standard = (await isFolder(defaults)) ? (await listed(defaults, '', fileMax, [], [])).sort() : [];
  const missing = [
    ...(own.some((f) => TASTE.includes(f)) ? [] : standard.filter((f) => TASTE.includes(f))),
    ...(own.some(reference) || frames.length ? [] : standard.filter(isPicture)),
  ];
  for (const file of missing) bytes.set(file, await readFile(join(defaults, file)));
  for (const file of frames) bytes.set(file, await readFile(join(target, file)));

  const files = [...bytes.keys()].sort();
  const hashes = Object.fromEntries(files.map((f) => [f, sha256(bytes.get(f)!)]));
  for (const file of files.filter((f) => !f.startsWith(FRAMES))) {
    if (missing.includes(file) || resolve(dir) !== resolve(target)) await writeAtomic(join(target, file), bytes.get(file)!);
  }
  const pictures = files.filter(reference);
  const taste = TASTE.find((f) => files.includes(f));
  const byFile = new Map(Object.entries(assets).map(([id, a]) => [a.file, id]));
  const use = (f: string) => byFile.get(f) ?? (f === taste ? 'taste' : pictures.includes(f) ? 'picture' : 'other');
  if (files.length) await writeAtomic(join(target, LIST), canonicalJson(Object.fromEntries(files.map((f) => [f, { sha256: hashes[f], use: use(f) }]))));

  // a copy made by an earlier run is still the default: it is told by its bytes
  const isDefault = async (f: string) => standard.includes(f) && hashes[f] === sha256(await readFile(join(defaults, f)));
  const defaultTaste = taste !== undefined && (await isDefault(taste));
  const ownPictures = pictures.length - frames.length - (await Promise.all(pictures.map(isDefault))).filter(Boolean).length;
  return {
    assets, pictures, taste: taste ? tasteOf(bytes.get(taste)!.toString('utf8')) : { always: [], never: [] },
    items: [
      item('inputs', 'block', lost, 'The folder of your files was not found.', 'Give --inputs a folder that exists.',
        `Taste rules: ${taste === undefined ? 'none' : defaultTaste ? 'the default ones of the harness' : 'yours'}. Reference pictures: ${ownPictures} of yours, ${pictures.length - frames.length - ownPictures} default.${frames.length ? ` Frames of your screen recordings: ${frames.length}.` : ''}`),
      item('assets', 'warn', refused, 'These files of yours do not go into the app.', 'Say may_ship "yes" and the licence in manifest.json.', 'Every asset may go into the app.'),
      ...(recordings.length || unseen.length ? [item('recordings', 'warn', unseen, 'These screen recordings of yours are not looked at.',
        'Give screenshots of them instead, or install the Command Line Tools (xcode-select --install) and check again.', 'Your screen recordings are seen as still pictures.')] : []),
    ],
  };
}

async function listed(dir: string, below: string, fileMax: number, refused: string[], unseen: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const e of await readdir(join(dir, below), { withFileTypes: true })) {
    const path = below ? `${below}/${e.name}` : e.name;
    if (e.name.startsWith('.')) continue;
    if (e.isDirectory()) { found.push(...(await listed(dir, path, fileMax, refused, unseen))); continue; }
    const [most, into] = isRecording(path) ? [RECORDING_MAX, unseen] : [fileMax, refused];
    if (!e.isFile()) into.push(`${path}: a link, not a file`);
    else if ((await lstat(join(dir, path))).size > most) into.push(`${path}: larger than ${most} bytes`);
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
      else if (a.kind === 'font' && !a.licence.trim()) refused.push(`${a.id} ${a.title}: a font needs its licence named`);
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
