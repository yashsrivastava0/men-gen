/** The state of a build that does not run: the conductor has not read the app model yet, so the screens come from disk. */
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { BuildSnapshot, ScreenModel } from '../contracts/index.ts';
import { brokenJourneys, readJson } from '../core/index.ts';
import type { Harness } from './context.ts';

export async function savedSnapshot(harness: Harness): Promise<BuildSnapshot> {
  const s = harness.conductor.snapshot();
  const dir = join(harness.paths.live, 'shared', 'model');
  const app = await readJson<{ source?: { label?: string }; journeys?: Record<string, { name: string }> }>(join(dir, 'app.json')).catch(() => null);
  if (!app || s.tiles.length) return s;
  const files = (await readdir(join(dir, 'screens')).catch(() => [])).filter((name) => name.endsWith('.json')).sort();
  const tasks = harness.state.tasks().filter((t) => t.kind === 'screen' || t.kind === 'example');
  const tiles: BuildSnapshot['tiles'] = [];
  for (const file of files) {
    const screen = await readJson<ScreenModel>(join(dir, 'screens', file));
    const status = tasks.findLast((t) => t.screen === screen.id)?.status;
    const state = status === 'done' || status === 'placeholder' || status === 'blocked' ? status : status === 'needs_user' ? 'needs you' : status === 'failed' ? 'blocked' : 'waiting';
    tiles.push({ screen: screen.id, title: screen.title, group: screen.group, state, shot: null });
  }
  const failing = [...(s.honest.failing ?? []), ...brokenJourneys(app.journeys ?? {}, harness.state.verifications())];
  return { ...s, tiles, honest: { ...s.honest, failing, stand_in: /stand.?in/i.test(app.source?.label ?? '') } };
}
