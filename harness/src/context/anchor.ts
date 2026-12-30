/** `cache.anchor_picture` (design 6.14): one approved example screen in the screen workers' group message from the start. Not verified that it helps. */
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import type { AppModel, Picture, TaskRecord } from '../contracts/index.ts';
import { canonicalJson, listFiles, readJson, writeAtomic } from '../core/index.ts';
import type { ContextDeps } from './index.ts';

interface Kept { screen: string; base64: string }
const APPROVED_LOOK = /-typical-web-small\.png$/; // the newest light picture of the usual state: what the user saw and approved

/** The same bytes for every screen worker of one phase or change, or they would be paid for again each time. */
export async function anchorPicture(deps: ContextDeps, task: TaskRecord, model: AppModel): Promise<{ picture: Picture; words: string } | null> {
  if (!deps.config.settings.cache?.anchor_picture || task.role !== 'screen') return null;
  const file = join(deps.paths.state, 'anchor', `${task.phase}${task.change ? `-${task.change}` : ''}.json`);
  const kept = await readJson<Kept>(file).catch(() => null) ?? await choose(deps, model);
  if (!kept) return null;
  await writeAtomic(file, canonicalJson(kept));
  return { picture: { mime: 'image/jpeg', base64: kept.base64 }, words: `The attached picture is ${kept.screen}, an example screen the user approved. Your screen belongs to the same family.` };
}

async function choose(deps: ContextDeps, model: AppModel): Promise<Kept | null> {
  const side = deps.config.settings.pictures.max_side_px;
  for (const screen of [...model.examples].sort()) {
    const dir = join(deps.paths.shots, screen);
    const shots = await Promise.all((await listFiles(dir)).filter((f) => APPROVED_LOOK.test(f)).map(async (f) => ({ path: join(dir, f), at: (await stat(join(dir, f))).mtimeMs })));
    const newest = shots.sort((a, b) => b.at - a.at)[0];
    if (!newest) continue;
    const small = await sharp(await readFile(newest.path)).resize(side, side, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    return { screen, base64: small.toString('base64') };
  }
  return null;
}
