/** The conductor hands a worker the records it needs: fault text and the third try's page, through the real context builder. */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { HarnessConfig } from '../../../src/contracts/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { createContext } from '../../../src/context/index.ts';
import { HARNESS_ROOT, buildPaths } from '../../../src/core/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';
import { live, newDisk, play } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

describe('what the conductor hands to a worker', () => {
  it('the third try reads the fault text and the third-try page; the first try reads neither', async () => {
    const model = await sampleModel('box-by-box');
    const paths = buildPaths(await mkdtemp(join(tmpdir(), 'handed-')), 'app');
    const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
    const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
    const read: { key: string; system: string; task: string }[] = [];
    hooks.change = (deps) => {
      const d = deps as ConductorDeps;
      d.context = {
        ...d.context,
        build: async (task, o) => {
          const c = await context.build(task, { ...o, model, appDir: paths.live });
          read.push({ key: String(task.brief.key), system: c.system.join('\n'), task: c.task });
          return c;
        },
      };
    };
    const l = live(newDisk(), { gate: (key) => key !== 'screen:SCR-003' });
    await play(l);
    const mine = read.filter((r) => r.key === 'screen:SCR-003');
    expect(l.starts.filter((s) => s.key === 'screen:SCR-003').map((s) => s.job)).toEqual(['screen', 'fixer-try3']);
    expect(mine).toHaveLength(2);
    expect([mine[0]!.system.includes('This is the third and last try'), mine[0]!.task.includes('problem: wrong')]).toEqual([false, false]);
    expect([mine[1]!.system.includes('This is the third and last try'), mine[1]!.task.includes('problem: wrong')]).toEqual([true, true]);
  });
});
