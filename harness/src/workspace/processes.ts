/** Child processes under one roof: own process group, short clean environment, limits, nothing left behind (design 5.6, 4.9). */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { setPriority, totalmem } from 'node:os';
import { dirname, join } from 'node:path';
import type { BuildPaths, Processes, RunOptions, RunResult, RunningProcess } from '../contracts/index.ts';
import { HarnessError, messageOf, redact, sha256 } from '../core/index.ts';
import { askBoxedGroup, killNoted, signalGroup, type ProcessNote } from './leftover-processes.ts';
import { openRelay } from './relay.ts';
import { boxed, sandboxWorks } from './sandbox.ts';

const GRACE_MS = 2_000; // between the polite signal and the hard one
const DEFAULT_LIMIT_MS = 600_000;
const alive = new Set<number>(); // of every instance, for the exit of the harness itself
process.once('exit', () => { for (const pid of alive) signalGroup(pid, 'SIGKILL'); });

/** Half the machine, never under 2 GB and never over 8 GB, for one child and everything it started. */
const DEFAULT_MEMORY_MB = Math.min(8_192, Math.max(2_048, Math.round(totalmem() / 2 ** 21)));
const SAMPLE_MS = 500;
/** macOS has no solid memory limit per process (design 5.6), so what each child and its descendants hold is watched. */
const watched = new Map<number, { limitMb: number; over(): void }>();
let sampling = false;

/**
 * What every watched child holds now, in KiB (`ps` counts the same way on macOS and Linux): its process group, and all
 * that descends from it. A program can leave the group (setsid), never the tree: in a Linux box what loses its parent
 * falls to the box's first process.
 */
function sample(): void {
  execFile('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,rss='], { env: {}, maxBuffer: 20_000_000 }, (_error, stdout) => {
    const groups = new Map<number, number[]>();
    const children = new Map<number, number[]>();
    const size = new Map<number, number>();
    const add = (to: Map<number, number[]>, key: number, pid: number): void => void (to.get(key)?.push(pid) ?? to.set(key, [pid]));
    for (const line of stdout.split('\n')) {
      const [pid, parent, group, kib] = line.trim().split(/\s+/).map(Number);
      if (!pid) continue;
      size.set(pid, kib ?? 0);
      add(children, parent!, pid);
      add(groups, group!, pid);
    }
    for (const [root, one] of watched) {
      const all = new Set([root, ...(groups.get(root) ?? [])]);
      for (const pid of all) for (const child of children.get(pid) ?? []) all.add(child); // a set also walks what is added meanwhile
      if ([...all].reduce((sum, pid) => sum + (size.get(pid) ?? 0), 0) <= one.limitMb * 1024) continue;
      watched.delete(root);
      one.over();
    }
    sampling = watched.size > 0;
    if (sampling) setTimeout(sample, SAMPLE_MS).unref();
  });
}
function watchMemory(group: number, limitMb: number, over: () => void): void {
  watched.set(group, { limitMb, over });
  if (!sampling) setTimeout(sample, SAMPLE_MS).unref();
  sampling = true;
}

/** Keeps the first and the last part of a long output. */
class Kept {
  private head: Buffer[] = [];
  private tail: Buffer[] = [];
  private headBytes = 0;
  private tailBytes = 0;
  private dropped = 0;
  add(chunk: Buffer): void {
    const room = HEAD_BYTES - this.headBytes;
    if (room > 0) {
      this.head.push(chunk.subarray(0, room));
      this.headBytes += Math.min(room, chunk.length);
      chunk = chunk.subarray(room);
    }
    if (chunk.length === 0) return;
    this.tail.push(chunk);
    this.tailBytes += chunk.length;
    while (this.tailBytes - this.tail[0]!.length >= TAIL_BYTES) {
      const gone = this.tail.shift()!.length;
      this.tailBytes -= gone;
      this.dropped += gone;
    }
  }
  text(): string {
    const middle = this.dropped > 0 ? `\n… ${this.dropped} bytes left out …\n` : '';
    return Buffer.concat(this.head).toString('utf8') + middle + Buffer.concat(this.tail).toString('utf8');
  }
}
const HEAD_BYTES = 1_000_000;
const TAIL_BYTES = 4_000_000;

/**
 * A private home and temp folder with a short path: programs put sockets there, and those names may have 104 letters.
 * `own` lies beside them: what the harness makes for one box, which no other box may see.
 */
function privateFolders(root: string): { home: string; temp: string; base: string; own: string } {
  const user = process.getuid?.() ?? 0;
  const base = `/private/tmp/mobigen-${user}-${sha256(root).slice(0, 8)}`;
  const parent = process.platform === 'darwin' ? base : base.replace('/private', '');
  const at = { base: parent, home: join(parent, 'home'), temp: join(parent, 't'), own: `${parent}-box` };
  for (const dir of [at.base, at.home, at.temp, at.own]) mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const dir of [at.base, at.own]) {
    const is = lstatSync(dir);
    if (!is.isDirectory() || is.uid !== user) throw new HarnessError('harness', `The folder ${dir} belongs to someone else.`);
  }
  return at;
}

function cleanEnv(folders: { home: string; temp: string }, extra: Record<string, string> = {}): Record<string, string> {
  for (const [name, value] of Object.entries(extra)) {
    if (redact(value) !== value) throw new HarnessError('secret_path', `The value of ${name} looks like a key. Keys are never given to a child process.`);
  }
  return {
    PATH: `${dirname(process.execPath)}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
    HOME: folders.home, TMPDIR: folders.temp, LANG: 'en_US.UTF-8', TERM: 'dumb', CI: '1', NO_COLOR: '1', ...extra,
  };
}

/** `openWhereNoBox`: true only where no real model writes code (practice mode, tests); see sandbox.ts. */
export function createProcesses(paths: BuildPaths, options: { openWhereNoBox?: boolean; memoryMb?: number } = {}): Processes {
  const memoryMb = options.memoryMb ?? DEFAULT_MEMORY_MB;
  const file = join(paths.state, 'processes.json');
  const mine = new Map<number, ProcessNote & { stop(): Promise<void> }>();
  let before: ProcessNote[] | null = null; // what an earlier harness process left in the file

  function leftBehind(): ProcessNote[] {
    if (before) return before;
    try {
      before = JSON.parse(readFileSync(file, 'utf8')) as ProcessNote[];
    } catch {
      before = []; // no file, or nothing usable in it
    }
    return before;
  }
  /** At once and without a disk flush: it only has to outlive the harness, not the machine. */
  function note(): void {
    const list = [...leftBehind(), ...[...mine.values()].map(({ pid, started, name }) => ({ pid, started, name }))];
    mkdirSync(paths.state, { recursive: true });
    writeFileSync(`${file}.next`, JSON.stringify(list));
    renameSync(`${file}.next`, file);
  }

  async function launch(name: string, cmd: string[], o: RunOptions, onChunk: (from: 'out' | 'err', chunk: Buffer) => void, onStopped: (why: string) => void = () => undefined) {
    o.signal?.throwIfAborted();
    const folders = privateFolders(paths.root);
    const isBoxed = o.sandbox === 'model-code' || o.sandbox === 'browser';
    const browser = o.sandbox === 'browser';
    const inLinuxBox = isBoxed && process.platform === 'linux' && sandboxWorks().ok;
    const env = cleanEnv(browser && inLinuxBox ? { home: '/tmp', temp: '/tmp' } : folders, o.env); // the box's own /tmp, gone with it
    // only the Linux box has a network of its own, so only there do the named ports need carrying
    const carry = inLinuxBox && (o.reach?.length || o.serves);
    const ports = { ...(o.reach ? { reach: o.reach } : {}), ...(o.serves ? { serves: o.serves } : {}) };
    const relay = carry ? await openRelay(folders.own, ports) : null;
    let box = { cmd, done: (): void => undefined };
    const release = (): void => { box.done(); relay?.close(); };
    const start = (): ChildProcess => {
      if (isBoxed) box = boxed(cmd, { paths, cwd: o.cwd, writable: o.writable ?? [], temp: folders.base, own: folders.own, ...(o.reads ? { reads: o.reads } : {}), ...(o.readOnly ? { readOnly: true } : {}) }, { ...options, browser, ...(relay ? { relay: { dir: relay.dir, ...ports } } : {}) });
      // bubblewrap starts the command at once: a priority set on it afterwards would come too late for the command
      const full = inLinuxBox && o.lowPriority ? ['/usr/bin/nice', '-n', '10', ...box.cmd] : box.cmd;
      return spawn(full[0]!, full.slice(1), { cwd: o.cwd, env, detached: true, stdio: [o.stdin === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    };
    let child: ChildProcess;
    try {
      child = start();
      await new Promise<void>((resolve, reject) => {
        child.once('spawn', resolve);
        child.once('error', (error) => reject(new HarnessError('did-not-run', `The command ${cmd[0]} could not be started: ${messageOf(error)}`)));
      });
    } catch (error) {
      release();
      throw error;
    }
    const pid = child.pid!;
    let timedOut = false;
    let stopped = ''; // why the harness ended it, when not for its time
    child.on('error', () => undefined); // a failed signal; the exit tells the rest
    child.stdout!.on('data', (c: Buffer) => onChunk('out', c));
    child.stderr!.on('data', (c: Buffer) => onChunk('err', c));
    if (o.stdin !== undefined) {
      child.stdin!.on('error', () => undefined); // it ended without reading; its exit code tells
      child.stdin!.end(o.stdin);
    }
    child.once('exit', () => signalGroup(pid, 'SIGKILL')); // what it started must not outlive it, nor hold its output open
    const exited = new Promise<number | null>((resolve) => {
      child.once('close', (code) => {
        watched.delete(pid);
        release();
        clearTimeout(timer);
        o.signal?.removeEventListener('abort', onAbort);
        alive.delete(pid);
        mine.delete(pid);
        note();
        resolve(code);
      });
    });
    const stop = async (): Promise<void> => {
      if (inLinuxBox) askBoxedGroup(pid);
      else signalGroup(pid, 'SIGTERM');
      const hard = setTimeout(() => signalGroup(pid, 'SIGKILL'), GRACE_MS);
      await exited;
      clearTimeout(hard);
    };
    const onAbort = (): void => void stop();
    const timer = o.timeoutMs === undefined ? undefined : setTimeout(() => { timedOut = true; void stop(); }, o.timeoutMs);
    alive.add(pid);
    mine.set(pid, { pid, started: Date.now(), name, stop });
    note();
    watchMemory(pid, memoryMb, () => {
      stopped = `error memory: stopped, it used more than ${memoryMb} MB of memory. Use less at once.`;
      onStopped(stopped);
      signalGroup(pid, 'SIGKILL');
    });
    if (o.lowPriority && !inLinuxBox) {
      try {
        setPriority(pid, 10);
      } catch {
        // it already ended
      }
    }
    o.signal?.addEventListener('abort', onAbort, { once: true });
    if (o.signal?.aborted) onAbort();
    return { pid, exited, stop, timedOut: () => timedOut, stopped: () => stopped };
  }

  return {
    async run(cmd, o): Promise<RunResult> {
      const out = new Kept();
      const err = new Kept();
      const from = performance.now();
      const child = await launch(cmd[0] ?? '', cmd, { ...o, timeoutMs: o.timeoutMs ?? DEFAULT_LIMIT_MS }, (where, chunk) => (where === 'out' ? out : err).add(chunk));
      const code = await child.exited;
      const why = child.stopped(); // first, where the callers that shorten an error still read it
      return { code, stdout: out.text(), stderr: why ? `${why}\n${err.text()}` : err.text(), timedOut: child.timedOut(), ms: Math.round(performance.now() - from) };
    },
    async start(name, cmd, o): Promise<RunningProcess> {
      const all = new Kept();
      const listeners = new Set<(line: string) => void>();
      const rest = { out: '', err: '' };
      const take = (where: 'out' | 'err', chunk: Buffer): void => {
        all.add(chunk);
        const lines = (rest[where] + chunk.toString('utf8')).split('\n');
        rest[where] = lines.pop()!;
        for (const line of lines) for (const fn of listeners) fn(line);
      };
      const child = await launch(name, cmd, o, take, (why) => take('err', Buffer.from(`${why}\n`)));
      return { pid: child.pid, name, onLine: (fn) => void listeners.add(fn), output: () => all.text(), stop: child.stop, exited: child.exited };
    },
    async killAll() {
      await Promise.all([...mine.values()].map((p) => p.stop()));
    },
    async killLeftovers() {
      const old = leftBehind();
      await killNoted(old);
      const { own } = privateFolders(paths.root); // what a killed harness left there
      if (!mine.size) for (const name of readdirSync(own)) rmSync(join(own, name), { recursive: true, force: true });
      before = [];
      note();
    },
  };
}
