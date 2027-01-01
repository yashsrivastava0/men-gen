/**
 * One harness process per build, and only `machine.builds_max` builds at once on one computer. Both are locks of the
 * operating system (src/core/machine-lock.ts), so they vanish with their process. state/lock itself is never deleted:
 * it only says who holds the lock.
 */
import { mkdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import type { Clock } from '../contracts/index.ts';
import { holdLock, isHeld, lockedError, placesOf, takePlace, type Held } from '../core/index.ts';

export async function takeLock(stateDir: string, clock: Clock): Promise<Held> {
  await mkdir(stateDir, { recursive: true });
  const answer = await holdLock(await realpath(stateDir), join(stateDir, 'lock'), clock.now());
  if (isHeld(answer)) return answer;
  throw lockedError(`This build is already being worked on by ${answer.say}. Stop that one first, or wait until it ends.`, answer);
}

/** One of the computer's `max` places for a build. */
export async function takeBuildSlot(max: number, clock: Clock): Promise<Held> {
  const answer = await takePlace(placesOf('builds'), max, clock.now());
  if (isHeld(answer)) return answer;
  throw lockedError(`This computer already builds ${max} app(s) at once (machine.builds_max), one of them by ${answer.say}. Stop one, or wait until it ends.`, answer);
}
