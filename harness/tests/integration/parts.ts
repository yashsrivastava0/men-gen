/** The real trial part and the real child processes, with no build record behind them. */
import { symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { loadConfig } from '../../src/config/index.ts';
import type { BuildPaths, BuildRecord, Processes, TrialService } from '../../src/contracts/index.ts';
import { exists, HarnessError, systemClock } from '../../src/core/index.ts';
import { createTrials } from '../../src/trial/index.ts';
import { createProcesses } from '../../src/workspace/index.ts';

export async function trialParts(paths: BuildPaths): Promise<{ processes: Processes; trials: TrialService; logged: unknown[] }> {
  const processes = createProcesses(paths, { openWhereNoBox: true });
  const logged: unknown[] = [];
  const record = {
    id: 'bld_01JGH0000000000000000000AA', app: 'skeleton', name: 'skeleton', phase: '1', status: 'running', app_version: 'v0', store: 'memory',
  } as BuildRecord;
  const trials = createTrials({
    paths,
    config: await loadConfig(),
    processes,
    clock: systemClock,
    state: { emit: () => {}, log: (line) => void logged.push(line), build: () => record, saveFault: async (fault) => void logged.push(fault) },
    workspace: {
      linkLibraries: async (dir) => {
        if (!(await exists(join(dir, 'node_modules')))) await symlink(paths.libraries, join(dir, 'node_modules'), 'dir');
      },
    },
    checks: { typedSpec: () => { throw new HarnessError('harness', 'The skeleton test runs no typed check.'); } },
  });
  return { processes, trials, logged };
}
