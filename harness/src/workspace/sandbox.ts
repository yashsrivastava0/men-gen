/**
 * The box around every process that runs model-written code (design 5.6): macOS `sandbox-exec`, and on Linux
 * bubblewrap (sandbox-linux.ts). No box, no run: the command is refused as did-not-run, never started open. One
 * exception: a Linux without bubblewrap and a caller that says no real model writes code (practice mode).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { BuildPaths } from '../contracts/index.ts';
import { HARNESS_ROOT, HarnessError } from '../core/index.ts';
import type { Ports } from './relay.ts';
import { browserBox, bwrapWorks, linuxBox, type Box, type BoxSpec } from './sandbox-linux.ts';

const BOX = '/usr/bin/sandbox-exec';
let works: { ok: boolean; why: string } | null = null;

/** Tried once: it is missing on Linux, and it cannot run inside another sandbox. */
export function sandboxWorks(): { ok: boolean; why: string } {
  if (works) return works;
  if (process.platform === 'linux') return (works = bwrapWorks());
  if (!existsSync(BOX)) return (works = { ok: false, why: 'sandbox-exec is not on this machine' });
  const test = spawnSync(BOX, ['-p', '(version 1)(allow default)', '/usr/bin/true'], { encoding: 'utf8', env: {} });
  return (works = { ok: test.status === 0, why: test.status === 0 ? '' : `sandbox-exec does not work here: ${(test.stderr || String(test.error ?? '')).trim()}` });
}

/** Links followed, because the system compares real paths. A folder that does not exist yet is spelled from its parent. */
function real(path: string): string {
  try {
    return realpathSync(path);
  } catch {
    const parent = dirname(path);
    return parent === path ? path : join(real(parent), path.slice(parent.length));
  }
}
const quoted = (path: string): string => `"${real(path).replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
const folders = (paths: string[]): string => paths.map((p) => `(subpath ${quoted(p)})`).join(' ');

/**
 * The one file of the libraries a bundle writes: Uniwind keeps the colour names of the app's theme (all set to `unset`)
 * in its own package, through a temporary file beside it. Without this, no app that loads global.css can be built.
 */
function themeNames(libraries: string): string {
  const folder = real(join(libraries, 'uniwind'));
  const spelled = folder.replace(/[.^$*+?()[\]{}|\\]/g, '\\$&').replaceAll('"', '.');
  return `(literal ${quoted(join(folder, 'uniwind.css'))}) (regex #"^${spelled}/\\.uniwind\\.css\\.[0-9]+\\.[0-9a-f]+\\.tmp$")`;
}

/** The last rule that matches wins, so the order is: open, closed, opened again for this process, closed for good. */
export function sandboxProfile(o: { paths: BuildPaths; cwd: string; writable: string[]; temp: string }): string {
  const home = homedir();
  const secrets = ['.ssh', '.aws', '.gnupg', '.config', '.docker', '.kube', '.netrc', '.npmrc', '.git-credentials', 'Library/Keychains', 'Library/Cookies'].map((n) => join(home, n));
  const mine = [o.cwd, ...o.writable, o.temp];
  return [
    '(version 1)', '(allow default)',
    '(deny file-write*)',
    `(deny file-read-data ${folders([...secrets, '/Library/Keychains', dirname(o.paths.root), join(HARNESS_ROOT, 'config')])})`,
    `(allow file-read-data ${folders([o.paths.root])})`,
    `(deny file-read-data ${folders([o.paths.state])})`,
    `(allow file-read-data ${folders(mine)})`,
    `(allow file-write* ${folders(mine)} ${themeNames(o.paths.libraries)} (literal "/dev/null") (literal "/dev/tty") (literal "/dev/dtracehelper") (regex #"^/dev/fd/"))`,
    `(deny file-write* ${folders([join(o.cwd, '.git')])})`,
    `(deny file-read-data ${folders([join(o.cwd, '.git')])})`,
    '(deny file-read-data (regex #"/\\.env(\\.[^/]*)?$"))',
    '(deny network*)',
    '(allow network-bind (local ip "localhost:*"))',
    '(allow network-inbound (local ip "localhost:*"))',
    '(allow network-outbound (remote ip "localhost:*"))',
    // one filter for each folder: sandbox-exec reads only the first path inside one (unix-socket ...)
    ...mine.map((p) => `(allow network* (local unix-socket ${folders([p])}) (remote unix-socket ${folders([p])}))`),
    '(deny signal)', '(allow signal (target same-sandbox))',
    '(deny appleevent-send)', '(deny lsopen)', // another app would run outside the box
    '(deny mach-lookup (global-name "com.apple.SecurityServer") (global-name "com.apple.securityd.xpc") (global-name "com.apple.secd"))',
  ].join('\n');
}

/**
 * `done` is called once the command has ended. `browser`: the test browser. It has a box only on Linux; on macOS it
 * runs as it always did, with the closed names and ports of its own settings (docs/runbooks/sessions-and-cloud.md).
 */
export function boxed(cmd: string[], spec: BoxSpec, o: { browser?: boolean; openWhereNoBox?: boolean; relay?: { dir: string } & Ports } = {}): Box {
  if (o.browser && process.platform === 'darwin') return { cmd, done: () => undefined };
  const can = sandboxWorks();
  if (!can.ok && o.openWhereNoBox && process.platform !== 'darwin') return { cmd, done: () => undefined };
  if (!can.ok) throw new HarnessError('did-not-run', `The command was not run: ${can.why}, and code written by a model never runs without the box.`);
  if (o.browser) return browserBox(cmd, spec, o.relay);
  return process.platform === 'linux' ? linuxBox(cmd, spec, o.relay) : { cmd: [BOX, '-p', sandboxProfile(spec), ...cmd], done: () => undefined };
}
