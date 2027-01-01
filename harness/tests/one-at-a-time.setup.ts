/**
 * On a computer with little memory only one whole test run or type check at a time, whichever session started it
 * (scripts/heavy.ts). A run of named files is small and does not wait.
 */
import type { TestProject } from 'vitest/node';
import { heavyTurn } from '../scripts/heavy.ts';

export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  const isPart = (project.vitest as { filenamePattern?: string[] }).filenamePattern !== undefined;
  const turn = isPart ? null : await heavyTurn('the harness tests');
  return async () => { await turn?.release(); };
}
