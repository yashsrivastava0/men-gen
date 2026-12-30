/**
 * M4, the lock half: is another harness process working on this build folder? The operating system holds the lock
 * (src/state/lock.ts, and a test keeps the two in step), so this tries it and lets it go at once. state/lock keeps its
 * text after a process ends, so the number in it proves nothing by itself.
 */
import { closeSync, constants, openSync } from 'node:fs';
import { readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import type { IntakeItem } from '../../contracts/index.ts';
import { messageOf, sha256 } from '../../core/index.ts';
import { item, notRun } from './item.ts';

const O_EXLOCK = 0x20; // sys/fcntl.h on macOS; Node has no name for it

/** true: held by another process. false: free, or held by this one. null: this system has no lock to try. */
export async function lockHeld(stateDir: string): Promise<boolean | null> {
  const path = join(stateDir, 'lock');
  const text = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (text === null || Number(/"pid":(\d+)/.exec(text)?.[1]) === process.pid) return false;
  if (process.platform === 'darwin') {
    try {
      closeSync(openSync(path, constants.O_RDWR | constants.O_NONBLOCK | O_EXLOCK));
      return false;
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException;
      if (code === 'EAGAIN' || code === 'EWOULDBLOCK') return true;
      throw error;
    }
  }
  if (process.platform !== 'linux') return null;
  const name = `\0mobigen-${sha256(await realpath(stateDir)).slice(0, 32)}`;
  return new Promise((done, failed) => {
    const server = createServer();
    server.once('error', (error: NodeJS.ErrnoException) => (error.code === 'EADDRINUSE' ? done(true) : failed(error)));
    server.listen(name, () => server.close(() => done(false)));
  });
}

export async function checkLock(held: () => Promise<boolean | null>): Promise<IntakeItem> {
  let other: boolean | null;
  try {
    other = await held();
  } catch (error) {
    return notRun('M4', 'block', `The lock of the build folder could not be tried: ${messageOf(error).slice(0, 200)}`);
  }
  if (other === null) return notRun('M4', 'info', 'The lock of the build folder cannot be tried on this system. It is taken when the build starts.');
  return item('M4', 'block', other ? ['state/lock'] : [], 'Another harness process is working on this build.', 'Stop it first, or wait until it ends.',
    'No other harness process is working on this build folder.');
}
