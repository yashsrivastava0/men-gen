/** Design 3.7, one process for each data folder: a holder that was killed is gone, even before its parent has collected it. */
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// loaded by a path in a variable: the template is type-checked by its own project, not by the harness
const FILE = '../../../template/runtime/server/store/memory/file.ts';
const { lockFolder } = (await import(/* @vite-ignore */ FILE)) as { lockFolder(folder: string): () => void };

it('the lock of a killed process that was not collected yet is taken over; the lock of a running one is kept', async () => {
  // the shell turns into `sleep`, which never collects its child: the child stays a zombie, as after kill -9 in a container
  const parent = spawn('sh', ['-c', 'sleep 0.1 & echo $!; exec sleep 30'], { stdio: ['ignore', 'pipe', 'ignore'] });
  const folder = mkdtempSync(join(tmpdir(), 'mde-lock-'));
  try {
    const pid = Number(await new Promise<string>((done) => parent.stdout.once('data', (c) => done(String(c)))));
    await new Promise((done) => setTimeout(done, 500));
    if (process.platform === 'linux') expect(readFileSync(`/proc/${pid}/stat`, 'utf8')).toContain(') Z ');
    writeFileSync(join(folder, 'store.lock'), String(pid));
    lockFolder(folder)();
    writeFileSync(join(folder, 'store.lock'), String(parent.pid));
    expect(() => lockFolder(folder)).toThrow(/in_use/);
    if (process.platform === 'linux') {
      // in a box the numbers start again: the killed server's number is another program's now, which began at another time
      writeFileSync(join(folder, 'store.lock'), `${process.pid} 1`);
      const unlock = lockFolder(folder);
      expect(readFileSync(join(folder, 'store.lock'), 'utf8')).toMatch(new RegExp(`^${process.pid} \\d\\d+$`));
      expect(() => lockFolder(folder)).toThrow(/in_use/); // its own, and still held
      unlock();
    }
  } finally {
    parent.kill('SIGKILL');
    rmSync(folder, { recursive: true, force: true });
  }
});

it('the lock of a process that is just ending is taken over a moment later', () => {
  const folder = mkdtempSync(join(tmpdir(), 'mde-lock-'));
  const holder = spawn('sleep', ['0.3'], { stdio: 'ignore' });
  try {
    writeFileSync(join(folder, 'store.lock'), String(holder.pid));
    lockFolder(folder)();
  } finally {
    holder.kill('SIGKILL');
    rmSync(folder, { recursive: true, force: true });
  }
});
