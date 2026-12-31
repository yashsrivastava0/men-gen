/** Requirement 15: the gate's lines name the screens, the files and the try. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git: slow when the machine is busy

let w: World;
let lines: Record<string, unknown>[] = [];
beforeEach(async () => {
  w = await world();
  lines = [];
  (w.deps.state as { log(l: Record<string, unknown>): void }).log = (l) => void lines.push(l);
});
afterEach(async () => { await w.clean(); });

it('a failed screen and a published one each leave a line with screen, try and files', async () => {
  const bad = await w.screenTask('SCR-1', 'TESTBAD');
  expect((await w.gate.submit(bad.id)).verdict).toBe('fail');
  expect(lines.find((l) => l['kind'] === 'gate')).toMatchObject({ result: 'fail', task: bad.id, role: 'screen', screen: 'SCR-1', try: 1, files: ['frontend/screens/SCR-1/Screen.tsx'] });

  const good = await w.screenTask('SCR-2', 'good');
  expect((await w.gate.submit(good.id)).verdict).toBe('pass');
  expect(lines.find((l) => l['kind'] === 'publish')).toMatchObject({ result: 'pass', tasks: [good.id], screens: ['SCR-2'], files: ['frontend/screens/SCR-2/Screen.tsx'] });
});
