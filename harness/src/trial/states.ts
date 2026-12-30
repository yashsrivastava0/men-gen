/** Starting states by name (design 7.8): tests/<SCR>/states/<name>.json, and the four base sets that always exist. */
import { join } from 'node:path';
import { HarnessError, listFiles, readJson } from '../core/index.ts';
import { testsRoot } from './common.ts';
import type { StartingState } from './types.ts';

const BASES = ['typical', 'full', 'broken', 'empty'];

export async function findState(testsDir: string, screen: string, name = 'typical'): Promise<{ name: string; state: StartingState }> {
  const plain = name.replace(`${screen}/`, '').replace(/\.json$/, '');
  const dir = join(await testsRoot(testsDir), screen, 'states');
  const names = (await listFiles(dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  if (names.includes(plain)) return { name: plain, state: { ...(await readJson<StartingState>(join(dir, `${plain}.json`))) } };
  if (BASES.includes(plain)) return { name: plain, state: { base: plain } };
  throw new HarnessError('not_found', `${screen} has no starting state '${plain}'. Use one of: ${[...names, ...BASES].join(', ')}`);
}

/** The zone of the person's phone. A state may name it; without one every run uses UTC, so dates never depend on this computer. */
export function zoneOf(state: StartingState): string {
  const zone = state.time_zone ?? state.clock?.time_zone ?? 'UTC';
  try {
    new Intl.DateTimeFormat('en', { timeZone: zone });
    return zone;
  } catch {
    throw new HarnessError('bad_args', `the starting state names the time zone '${zone}', which does not exist. Use a name like Europe/Berlin`);
  }
}
