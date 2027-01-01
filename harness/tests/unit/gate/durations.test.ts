/** S12: every step of the gate says how long it took, so that idle time can be explained from the build log. */
import { expect, test, vi } from 'vitest';
import { all, world } from './world.ts';

vi.setConfig({ testTimeout: 90_000 });

test('a batch logs the time of each of its steps and of each check', async () => {
  const w = await world();
  const lines: Record<string, unknown>[] = [];
  (w.deps.state as unknown as { log: (l: Record<string, unknown>) => void }).log = (l) => void lines.push(l);
  await all(w, [await w.screenTask('SCR-1', 'good')]);
  await w.clean();
  const batch = lines.find((l) => l['kind'] === 'gate' && l['step'] === 'batch')!;
  expect(Object.keys(batch['took'] as object)).toEqual(['verify', 'stage', 'check', 'build', 'tests', 'publish']);
  expect(typeof batch['ms']).toBe('number');
  expect(lines.filter((l) => l['kind'] === 'check').map((l) => [l['step'], typeof l['ms']])).toEqual([['gate', 'number'], ['whole app', 'number']]);
});
