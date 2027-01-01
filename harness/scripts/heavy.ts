/**
 * One heavy job at a time on a computer with little memory (under 24 GB), whichever session or folder it was started in:
 *
 *   node scripts/heavy.ts "tsc --noEmit && tsc --noEmit -p studio"
 *
 * It waits for its turn, runs the command and ends with its code. `scripts/heavy.py` of the repository takes the same
 * place for the Python side. MDE_HEAVY=1 says that the place is already held (a heavy job that starts another) or that
 * it is not wanted.
 */
import { spawn } from 'node:child_process';
import { HEAVY_JOB, isSmallMachine, waitForPlace, type Held } from '../src/core/index.ts';

export async function heavyTurn(what: string): Promise<Held | null> {
  if (!isSmallMachine() || process.env.MDE_HEAVY === '1') return null;
  const turn = await waitForPlace(HEAVY_JOB, 1, {
    what: `${what} in ${process.cwd()}`,
    onWait: (holder) => console.error(`Waiting for its turn: one heavy job at a time on this computer. Now: ${holder.say}.`),
  });
  process.env.MDE_HEAVY = '1';
  return { release: async () => { delete process.env.MDE_HEAVY; await turn.release(); } };
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2);
  if (!command) {
    console.error('usage: node scripts/heavy.ts "<command>" [more arguments]');
    process.exit(2);
  }
  const turn = await heavyTurn(command);
  const child = spawn([command, ...rest.map((a) => `'${a.replaceAll("'", `'\\''`)}'`)].join(' '), { shell: true, stdio: 'inherit' });
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => void child.kill(signal));
  const code = await new Promise<number>((resolve) => {
    child.once('error', () => resolve(127));
    child.once('exit', (status, signal) => resolve(status ?? (signal ? 1 : 0)));
  });
  await turn?.release();
  process.exitCode = code;
}
