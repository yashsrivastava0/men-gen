/** Everything code writes from the app model (design 2.7): made again on every change, seeded once, checked byte by byte. */
import { readFile, rm } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import type { AppModel, GeneratedManifest, Generators } from '../contracts/index.ts';
import { HarnessError, appPath, canonicalJson, exists, listFiles, readJson, sha256, writeAtomic } from '../core/index.ts';
import { appOutputs, appSeeds, isStub, placeholder, shell } from './app/index.ts';
import { assetFile, dataOutputs, dataSeeds } from './data/index.ts';
import { compare } from './shared/text.ts';

export const MANIFEST = 'shared/generated/manifest.json';
const FOLDERS = ['shared/generated/', 'shared/model/', 'shared/changes/', 'app/', 'tests/generated/'];
const FILES = ['global.css', 'frontend/theme/values.ts'];

type Files = Map<string, string | Uint8Array>;

export function createGenerators(): Generators {
  return {
    async generate(model, appDir) {
      const files = allOutputs(model);
      const manifest = manifestOf(files, model);
      const before = await oldManifest(appDir);
      for (const [path, data] of files) await writeIfChanged(join(appDir, path), data);
      await copyAssets(model, appDir);
      for (const path of Object.keys(before.files)) {
        // the old manifest is a file on disk: it may only name places that belong to the generators
        if (!Object.hasOwn(manifest.files, path) && isGenerated(path)) await rm(join(appDir, appPath(path)), { force: true });
      }
      await writeIfChanged(join(appDir, MANIFEST), canonicalJson(manifest));
      return manifest;
    },

    async seed(model, appDir) {
      const written: string[] = [];
      for (const [path, text] of joined(dataSeeds(model), appSeeds(model))) {
        const target = join(appDir, appPath(path));
        if (await exists(target)) continue;
        await writeAtomic(target, text);
        written.push(path);
      }
      return written;
    },

    async verify(model, appDir) {
      const wanted = manifestOf(allOutputs(model), model).files;
      wanted[MANIFEST] = sha256(canonicalJson({ files: { ...wanted } }));
      const different: string[] = [];
      for (const path of Object.keys(wanted).sort(compare)) {
        const data = await readFile(join(appDir, path)).catch(() => null);
        if (!data || sha256(data) !== wanted[path]) different.push(path);
      }
      for (const path of await listFiles(join(appDir, 'shared/generated'))) {
        if (!Object.hasOwn(wanted, `shared/generated/${path}`)) different.push(`shared/generated/${path}`);
      }
      return { same: different.length === 0, different };
    },

    shell, placeholder, isGenerated, isStub,
  };
}

export function isGenerated(path: string): boolean {
  const clean = appPath(path).toLowerCase();
  return FILES.includes(clean) || FOLDERS.some((folder) => clean.startsWith(folder) || `${clean}/` === folder);
}

/** Two builders write here. A path both claim is a fault of the harness, never "the last one wins". */
function joined<T>(a: Map<string, T>, b: Map<string, T>): [string, T][] {
  const all = new Map<string, T>();
  const keys = new Map<string, string>();
  for (const [path, data] of [...a, ...b]) {
    const clean = appPath(path);
    const same = keys.get(clean.toLowerCase());
    if (same) throw new HarnessError('harness', `Two generated files would be the same file on this disk: ${same} and ${clean}.`);
    keys.set(clean.toLowerCase(), clean);
    all.set(clean, data);
  }
  return [...all].sort(([x], [y]) => compare(x, y));
}

function allOutputs(model: AppModel): Files {
  return new Map(joined<string | Uint8Array>(dataOutputs(model), appOutputs(model)));
}

const shippable = (model: AppModel) => Object.entries(model.assets).filter(([, asset]) => asset.may_ship === 'yes').sort(([a], [b]) => compare(a, b));

function manifestOf(files: Files, model: AppModel): GeneratedManifest {
  const all: [string, string][] = [...files].map(([path, data]) => [path, sha256(data)]);
  for (const [id, asset] of shippable(model)) all.push([assetFile(id, asset.file), asset.sha256]);
  return { files: Object.fromEntries(all.sort(([a], [b]) => compare(a, b))) };
}

async function oldManifest(appDir: string): Promise<GeneratedManifest> {
  const path = join(appDir, MANIFEST);
  if (!(await exists(path))) return { files: {} };
  const old = await readJson<Partial<GeneratedManifest>>(path).catch(() => null); // unreadable: delete nothing, it is written anew
  return { files: old?.files && typeof old.files === 'object' ? old.files : {} };
}

async function writeIfChanged(path: string, data: string | Uint8Array): Promise<void> {
  const old = await readFile(path).catch(() => null);
  if (old && sha256(old) === sha256(data)) return;
  await writeAtomic(path, data);
}

/** The bytes of an asset are the owner's file in builds/<app>/inputs. A copy with the right hash is left alone. */
async function copyAssets(model: AppModel, appDir: string): Promise<void> {
  for (const [id, asset] of shippable(model)) {
    const target = join(appDir, assetFile(id, asset.file));
    const now = await readFile(target).catch(() => null);
    if (now && sha256(now) === asset.sha256) continue;
    const places = isAbsolute(asset.file) ? [asset.file] : ['..', '../..', '../../..', '.'].flatMap((up) => [resolve(appDir, up, 'inputs', asset.file), resolve(appDir, up, asset.file)]);
    let data: Uint8Array | null = null;
    for (const place of places) {
      const bytes = await readFile(place).catch(() => null);
      if (bytes && sha256(bytes) === asset.sha256) { data = bytes; break; }
    }
    if (!data) throw new HarnessError('missing_asset', `The file ${asset.file} of the asset ${id} is not in the inputs, or it was changed. Add it again.`, { asset: id });
    await writeAtomic(target, data);
  }
}
