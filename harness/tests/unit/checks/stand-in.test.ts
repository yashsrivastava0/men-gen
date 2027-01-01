/** The mode a practice screen reads from the address is refused in a screen a model wrote: it would pass the mode tests by construction. */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createChecks, type ChecksDeps } from '../../../src/checks/index.ts';
import type { Generators, HarnessConfig, Processes, StateStore, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, systemClock } from '../../../src/core/index.ts';
import { referenceModel } from './model.ts';

const SCREEN = 'frontend/screens/SCR-003/Screen.tsx';
const KIT = 'frontend/kit/Mode.tsx';

/** What the book step says of these files, in a build that is paid for (`live`) or a practice one. */
async function refused(live: boolean, files: Record<string, string>): Promise<(string | null)[]> {
  const dir = mkdtempSync(join(tmpdir(), 'stand-in-'));
  const paths = { ...buildPaths(dir, 'app'), template: join(dir, 'template') };
  mkdirSync(paths.template, { recursive: true });
  writeFileSync(join(paths.template, 'tsconfig.json'), '{}');
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(paths.live, path)), { recursive: true });
    writeFileSync(join(paths.live, path), text);
  }
  const checks = createChecks({
    paths, clock: systemClock, processes: {} as Processes, config: { live, settings: { tests: { per_screen_max: null } } } as unknown as HarnessConfig,
    state: { requests: () => [], hasBuild: () => false } as unknown as StateStore,
    generators: { isGenerated: () => false, isStub: () => false } as unknown as Generators,
  } satisfies ChecksDeps);
  const task = { id: 'tsk_1', role: 'screen', screen: 'SCR-003', screens: [], change: null, lease: ['frontend/'], files: Object.keys(files).map((path) => ({ path, action: 'write', sha256: null })) } as unknown as TaskRecord;
  const report = await checks.check({ appDir: paths.live, task, model: referenceModel() });
  return report.steps.find((s) => s.name === 'book')!.problems.filter((p) => p.check === 'BK-mode').map((p) => p.file);
}

const imports = (name: string) => `import { ${name} } from '@runtime';\nexport default function Screen() { return ${name.split(' ').at(-1)}(); }\n`;

describe('useStandInMode', () => {
  it.each([
    ['by its name', imports('useStandInMode')],
    ['under another name', imports('useStandInMode as useMode')],
    ['by reading the address itself', "import { useLocalSearchParams } from 'expo-router';\nexport default function Screen() { return useLocalSearchParams()['stand_in_mode']; }\n"],
  ])('is refused in a real screen %s', async (_how, text) => {
    expect(await refused(true, { [SCREEN]: text })).toEqual([SCREEN]);
  });

  it('is refused in a real kit part too', async () => {
    expect(await refused(true, { [KIT]: imports('useStandInMode') })).toEqual([KIT]);
  });

  it('stays open to a practice screen', async () => {
    expect(await refused(false, { [SCREEN]: imports('useStandInMode'), [KIT]: imports('useStandInMode') })).toEqual([]);
  });
});
