/** The reference app's model (builder 7), read from its files. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { AppModel, ScreenModel } from '../../../src/contracts/index.ts';

const DIR = join(import.meta.dirname, '../../fixtures/reference-app/model');
export function referenceModel(): AppModel {
  const model = JSON.parse(readFileSync(join(DIR, 'app.json'), 'utf8')) as AppModel;
  model.screens = {};
  for (const f of readdirSync(join(DIR, 'screens')).sort()) {
    const s = JSON.parse(readFileSync(join(DIR, 'screens', f), 'utf8')) as ScreenModel;
    model.screens[f.replace('.json', '')] = { ...s, id: f.replace('.json', '') };
  }
  return model;
}
