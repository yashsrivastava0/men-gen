/** The app model on disk: shared/model/app.json and shared/model/screens/<SCR-ID>.json (design 2.5). Only code writes them. */
import { readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { z } from 'zod';
import type { AppModel, ScreenModel } from '../contracts/index.ts';
import { canonicalJson, HarnessError, messageOf, writeAtomic } from '../core/index.ts';
import { appFileSchema, modelSchema, screenModel } from './schema.ts';

const FOLDER = 'shared/model';
const SCREENS = `${FOLDER}/screens`;

/** "calls.addTask.path: expected string" for the first few problems. */
export function shapeProblems(error: z.ZodError, most = 5): string {
  const lines = error.issues.slice(0, most).map((i) => `${i.path.join('.') || 'the model'}: ${i.message}`);
  const more = error.issues.length - lines.length;
  return lines.join('; ') + (more > 0 ? `; and ${more} more` : '');
}

async function readShape<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    throw new HarnessError('model_unreadable', `The app model file ${path} cannot be read: ${messageOf(error)}`, { path });
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new HarnessError('model_shape', `The app model file ${path} has a wrong shape. ${shapeProblems(parsed.error)}`, { path });
  return parsed.data;
}

export async function loadModel(appDir: string): Promise<AppModel> {
  const app = await readShape(join(appDir, FOLDER, 'app.json'), appFileSchema);
  const names = (await readdir(join(appDir, SCREENS)).catch(() => [] as string[])).filter((n) => n.endsWith('.json')).sort();
  const screens: Record<string, ScreenModel> = {};
  for (const name of names) {
    const screen = await readShape(join(appDir, SCREENS, name), screenModel);
    if (`${screen.id}.json` !== name) {
      throw new HarnessError('model_shape', `The file ${SCREENS}/${name} holds the screen ${screen.id}. File name and ID must be the same.`);
    }
    screens[screen.id] = screen;
  }
  return { ...app, screens } as AppModel;
}

/** Writes only what changed, deletes the files of screens that are gone, and says which paths it touched. */
export async function saveModel(appDir: string, model: AppModel): Promise<string[]> {
  const parsed = modelSchema.safeParse(model);
  if (!parsed.success) throw new HarnessError('model_shape', `The app model was not saved: its shape is wrong. ${shapeProblems(parsed.error)}`);
  const { screens, ...app } = model;
  const files = new Map<string, string>([[`${FOLDER}/app.json`, canonicalJson(app)]]);
  for (const id of Object.keys(screens).sort()) {
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new HarnessError('unsafe_name', `The screen ID ${id} is no safe file name.`);
    files.set(`${SCREENS}/${id}.json`, canonicalJson(screens[id]));
  }
  const touched: string[] = [];
  for (const [path, text] of files) {
    if ((await readFile(join(appDir, path), 'utf8').catch(() => null)) === text) continue;
    await writeAtomic(join(appDir, path), text);
    touched.push(path);
  }
  for (const name of await readdir(join(appDir, SCREENS)).catch(() => [] as string[])) {
    const path = `${SCREENS}/${name}`;
    if (!name.endsWith('.json') || files.has(path)) continue;
    await rm(join(appDir, path));
    touched.push(path);
  }
  return touched.sort();
}
