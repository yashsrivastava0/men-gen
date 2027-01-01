/** S12: every step of the gate says how long it took, so that idle time can be explained from the build log. */
import { expect, test, vi } from 'vitest';
import { all, world } from './world.ts';

vi.setConfig({ testTimeout: 90_000 });

test('a batch logs the time of each of its steps and of each check', async () => {
  const w = await world();
  const lines: Record<string, unknown>[] = [];
  (w.deps.state as unknown as { log: (l: Record<string, unknown>) => void }).log = (l) => void lines.push(l);
  await all(w, [await w.screenTask('SCR-1', 'good')]);
  await all(w, [await w.task(null, { 'shared/rules/a.ts': 'x' }, { role: 'shared-fixer', lease: ['shared/rules/'] })]);
  await w.clean();
  const batch = lines.find((l) => l['kind'] === 'gate' && l['step'] === 'batch')!;
  expect(Object.keys(batch['took'] as object)).toEqual(['verify', 'stage', 'check', 'build', 'tests', 'publish']);
  expect(typeof batch['ms']).toBe('number');
  // screens alone cannot break anything else, so only the shared change has the whole app checked (S6)
  expect(lines.filter((l) => l['kind'] === 'check').map((l) => [l['step'], typeof l['ms']])).toEqual([['gate', 'number'], ['gate', 'number'], ['whole app', 'number']]);
});
