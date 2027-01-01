/**
 * Locks that end with the process that holds them, also after kill -9, and that two processes cannot take at the same
 * time. A PID file is a race, and a stale unix socket has to be deleted before it can be bound again, which is one too.
 * So the operating system holds them: on the Mac `open` takes an exclusive lock in the same step (O_EXLOCK) and frees it
 * when the process ends. Linux has no such flag; there it is a socket in the abstract namespace, which has no file and
 * also ends with its process. The file is never deleted: it only says who holds the lock.
 *
 * `scripts/heavy.py` of the repository takes the same places in the same way: change both together.
 */
import { randomUUID } from 'node:crypto';
import { closeSync, constants, ftruncateSync, openSync, writeSync } from 'node:fs';
import { mkdir, open, readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { HarnessError } from './errors.ts';
import { sha256 } from './hash.ts';

export interface Held { release(): Promise<void> }
export interface Holder { pid: number | null; say: string }

const O_EXLOCK = 0x20; // sys/fcntl.h on macOS; Node has no name for it
const LOOK_AGAIN_MS = 1_000;

/** `key` names the lock on Linux, `path` is the file that says who holds it (and the lock itself on the Mac). */
export async function holdLock(key: string, path: string, started: Date, what = ''): Promise<Held | Holder> {
  const text = `${JSON.stringify({ pid: process.pid, started: started.toISOString(), token: randomUUID(), ...(what ? { what } : {}) })}\n`;
  return process.platform === 'darwin' ? byFlag(path, text) : bySocket(key, path, text);
}
export const isHeld = (answer: Held | Holder): answer is Held => 'release' in answer;

/** The set of places of one kind of work. `MDE_BUILD_SLOTS` names other places: the tests are not in the way of a real build. */
export const placesOf = (kind: 'builds' | 'bundles'): string => {
  const own = process.env.MDE_BUILD_SLOTS;
  return `mobigen-${own ? (kind === 'builds' ? own : `${own}-${kind}`) : kind}`;
};
/** The one place for a developer's heavy job on a small computer: a whole test run or a type check, in any session. */
export const HEAVY_JOB = 'mobigen-heavy';

/** One of the computer's `max` places of a set, or who holds the last one. */
export async function takePlace(set: string, max: number, started: Date, what = ''): Promise<Held | Holder> {
  const dir = join(tmpdir(), set);
  await mkdir(dir, { recursive: true });
  let last: Holder = { pid: null, say: 'another process' };
  for (let place = 1; place <= max; place += 1) {
    const answer = await holdLock(`${set}/${place}`, join(dir, `slot-${place}`), started, what);
    if (isHeld(answer)) return answer;
    last = answer;
  }
  return last;
}

/** The same, but it waits for its turn. `onWait` is told once who is in the way. */
export async function waitForPlace(set: string, max: number, o: { what?: string; signal?: AbortSignal; onWait?(holder: Holder): void; lookAgainMs?: number } = {}): Promise<Held> {
  for (let told = false; ; told = true) {
    o.signal?.throwIfAborted();
    const answer = await takePlace(set, max, new Date(), o.what);
    if (isHeld(answer)) return answer;
    if (!told) o.onWait?.(answer);
    await sleep(o.lookAgainMs ?? LOOK_AGAIN_MS, undefined, o.signal ? { signal: o.signal } : {});
  }
}

/** A plain descriptor, not a FileHandle: Node closes a forgotten FileHandle by itself, and the lock would go with it. */
async function byFlag(path: string, text: string): Promise<Held | Holder> {
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDWR | constants.O_CREAT | constants.O_NONBLOCK | O_EXLOCK, 0o600);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EAGAIN' || code === 'EWOULDBLOCK') return holderOf(path);
    throw error;
  }
  ftruncateSync(fd);
  writeSync(fd, text, 0);
  let isOpen = true;
  return {
    async release() {
      if (!isOpen) return;
      isOpen = false;
      ftruncateSync(fd);
      closeSync(fd);
    },
  };
}

async function bySocket(key: string, path: string, text: string): Promise<Held | Holder> {
  const server = createServer((socket) => socket.destroy());
  const name = `\0mobigen-${sha256(key).slice(0, 32)}`;
  const isMine = await new Promise<boolean>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => (error.code === 'EADDRINUSE' ? resolve(false) : reject(error)));
    server.listen(name, () => resolve(true));
  });
  if (!isMine) return holderOf(path);
  server.unref();
  const file = await open(path, 'w', 0o600);
  await file.writeFile(text).finally(() => file.close());
  return { release: () => new Promise((resolve) => void server.close(() => resolve())) };
}

async function holderOf(path: string): Promise<Holder> {
  const text = await readFile(path, 'utf8').catch(() => '');
  const who = /"pid":\s*(\d+),\s*"started":\s*"([^"]+)"/.exec(text);
  const what = /"what":\s*"([^"]+)"/.exec(text)?.[1];
  return { pid: who ? Number(who[1]) : null, say: who ? `process ${who[1]}, since ${who[2]}${what ? ` (${what})` : ''}` : 'another process' };
}

export function lockedError(message: string, holder: Holder): HarnessError {
  return new HarnessError('locked', message, { pid: holder.pid });
}
