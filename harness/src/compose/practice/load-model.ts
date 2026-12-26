/** Reads the app model of a folder: shared/model/app.json and one file for each screen (design 2.5). */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, ScreenModel } from '../../contracts/index.ts';
import { readJson } from '../../core/index.ts';

export async function loadModel(appDir: string): Promise<AppModel> {
  const dir = join(appDir, 'shared/model');
  const app = await readJson<AppModel>(join(dir, 'app.json'));
  const names = (await readdir(join(dir, 'screens'))).filter((n) => n.endsWith('.json')).sort();
  const screens = await Promise.all(names.map((n) => readJson<ScreenModel>(join(dir, 'screens', n))));
  return { ...app, screens: Object.fromEntries(screens.map((s) => [s.id, s])) };
}
