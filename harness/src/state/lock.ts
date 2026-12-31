/**
 * One harness process per build, and only `machine.builds_max` builds at once on one computer. The lock must vanish with its process, also after kill -9, and taking over a dead
 * one must not be a race. A PID file is a race, and a stale unix socket has to be deleted before it can be bound
 * again, which is one too. So the operating system holds it: on the Mac `open` takes an exclusive lock in the same
 * step (O_EXLOCK) and frees it when the process ends. Linux has no such flag; there it is a socket in the abstract
 * namespace, which has no file and also ends with its process.
 * state/lock itself is never deleted: it only says who holds the lock. The places of the computer are held the same way,
 * one lock for each, in a folder of the computer's temporary files.
 */
import { randomUUID } from 'node:crypto';
import { closeSync, constants, ftruncateSync, openSync, writeSync } from 'node:fs';
import { mkdir, open, readFile, realpath } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Clock } from '../contracts/index.ts';
import { HarnessError, sha256 } from '../core/index.ts';

const O_EXLOCK = 0x20; // sys/fcntl.h on macOS; Node has no name for it

export async function takeLock(stateDir: string, clock: Clock): Promise<{ release(): Promise<void> }> {
  await mkdir(stateDir, { recursive: true });
  const path = join(stateDir, 'lock');
  const text = `${JSON.stringify({ pid: process.pid, started: clock.now().toISOString(), token: randomUUID() })}\n`;
  return process.platform === 'darwin' ? lockByFlag(path, text) : lockBySocket(await realpath(stateDir), path, text);
}

/** One of the computer's `max` places for a build. `MDE_BUILD_SLOTS` names another set of places (the tests use it). */
export async function takeBuildSlot(max: number, clock: Clock): Promise<{ release(): Promise<void> }> {
  const set = `mobigen-${process.env.MDE_BUILD_SLOTS || 'builds'}`;
  const dir = join(tmpdir(), set);
  await mkdir(dir, { recursive: true });
  let taken = '';
  for (let place = 1; place <= max; place += 1) {
    const path = join(dir, `slot-${place}`);
    const text = `${JSON.stringify({ pid: process.pid, started: clock.now().toISOString(), token: randomUUID() })}\n`;
    try {
      return await (process.platform === 'darwin' ? lockByFlag(path, text) : lockBySocket(`${set}/${place}`, path, text));
    } catch (error) {
      if (!(error instanceof HarnessError) || error.code !== 'locked') throw error;
      taken = /by (.*?)\. Stop/.exec(error.message)?.[1] ?? 'another process';
    }
  }
  throw new HarnessError('locked', `This computer already builds ${max} app(s) at once (machine.builds_max), one of them by ${taken}. Stop one, or wait until it ends.`);
}

/** A plain descriptor, not a FileHandle: Node closes a forgotten FileHandle by itself, and the lock would go with it. */
async function lockByFlag(path: string, text: string): Promise<{ release(): Promise<void> }> {
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDWR | constants.O_CREAT | constants.O_NONBLOCK | O_EXLOCK, 0o600);
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'EAGAIN' || code === 'EWOULDBLOCK') throw await held(path);
    throw error;
  }
  ftruncateSync(fd);
  writeSync(fd, text, 0);
  let isHeld = true;
  return {
    async release() {
      if (!isHeld) return;
      isHeld = false;
      ftruncateSync(fd);
      closeSync(fd);
    },
  };
}

async function lockBySocket(key: string, path: string, text: string): Promise<{ release(): Promise<void> }> {
  const server = createServer((socket) => socket.destroy());
  const name = `\0mobigen-${sha256(key).slice(0, 32)}`;
  await new Promise<void>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      if (error.code === 'EADDRINUSE') held(path).then(reject, reject);
      else reject(error);
    });
    server.listen(name, resolve);
  });
  server.unref();
  const file = await open(path, 'w', 0o600);
  await file.writeFile(text).finally(() => file.close());
  return { release: () => new Promise((resolve) => void server.close(() => resolve())) };
}

async function held(path: string): Promise<HarnessError> {
  const text = await readFile(path, 'utf8').catch(() => '');
  const who = /"pid":(\d+),"started":"([^"]+)"/.exec(text);
  const say = who ? `process ${who[1]}, since ${who[2]}` : 'another process';
  return new HarnessError('locked', `This build is already being worked on by ${say}. Stop that one first, or wait until it ends.`, { pid: who ? Number(who[1]) : null });
}
