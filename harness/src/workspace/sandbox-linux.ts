/**
 * The same box on Linux, made with bubblewrap: the system read only, no network but its own loopback, its own process
 * list, no capabilities, and nothing of the person's home, other builds, the harness's settings or any `.env`.
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, realpathSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BuildPaths } from '../contracts/index.ts';
import { HARNESS_ROOT } from '../core/index.ts';
import type { Ports } from './relay.ts';

const BWRAP = '/usr/bin/bwrap';
const INSIDE = fileURLToPath(new URL('./relay-inside.mjs', import.meta.url));
const BASE = ['--die-with-parent', '--unshare-all', '--cap-drop', 'ALL', '--ro-bind', '/', '/', '--dev', '/dev', '--proc', '/proc'];

export function bwrapWorks(): { ok: boolean; why: string } {
  if (!existsSync(BWRAP)) return { ok: false, why: 'bubblewrap is not installed (apt-get install bubblewrap)' };
  const test = spawnSync(BWRAP, [...BASE, '/usr/bin/true'], { encoding: 'utf8', env: {} });
  return { ok: test.status === 0, why: test.status === 0 ? '' : `bubblewrap does not work here: ${(test.stderr || String(test.error ?? '')).trim()}` };
}

export interface BoxSpec { paths: BuildPaths; cwd: string; writable: string[]; temp: string }

/** Every `.env` file in a folder, covered with an empty one. */
function noKeys(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).filter((n) => /^\.env(\..*)?$/.test(n) && statSync(join(folder, n)).isFile()).flatMap((n) => ['--ro-bind', '/dev/null', join(folder, n)]);
}

export interface Box { cmd: string[]; done(): void }

/** Later lines win, so the order is: all read only, then closed, opened again for this process, closed for good. */
export function linuxBox(cmd: string[], o: BoxSpec, relay?: { dir: string } & Ports): Box {
  const closed: string[] = []; // emptied folders, made read only once everything inside them is in place
  const hide = (path: string): string[] => {
    if (!existsSync(path)) return [];
    closed.push(path);
    return ['--tmpfs', path];
  };
  const read = (path: string): string[] => (existsSync(path) ? ['--ro-bind', path, path] : []);
  const git = join(o.cwd, '.git');
  // Uniwind writes the theme's colour names into its own package while bundling: it gets a copy, thrown away after
  const uniwind = join(o.paths.libraries, 'uniwind');
  const copy = existsSync(uniwind) ? mkdtempSync(join(o.temp, 'u-')) : null;
  if (copy) cpSync(realpathSync(uniwind), copy, { recursive: true, verbatimSymlinks: true });
  const args = [
    ...BASE,
    ...[...new Set([homedir(), '/root', '/run', '/tmp', '/var/tmp'])].flatMap(hide),
    ...read(HARNESS_ROOT), ...hide(join(HARNESS_ROOT, 'config')),
    ...hide(dirname(o.paths.root)), ...read(o.paths.root), ...hide(o.paths.state),
    ...read(o.paths.libraries),
    ...[o.temp, o.cwd, ...o.writable].flatMap((p) => (existsSync(p) ? ['--bind', p, p] : [])),
    ...(copy ? ['--bind', copy, realpathSync(uniwind)] : []),
    ...(existsSync(git) ? (statSync(git).isDirectory() ? hide(git) : ['--ro-bind', '/dev/null', git]) : []),
    ...[dirname(HARNESS_ROOT), HARNESS_ROOT, o.paths.root, o.cwd].flatMap(noKeys),
  ];
  // a folder the command may write is never closed again, also when it lies on an emptied one
  const remount = closed.filter((p) => ![o.temp, o.cwd, ...o.writable].includes(p)).flatMap((p) => ['--remount-ro', p]);
  const inner = relay ? [process.execPath, INSIDE, JSON.stringify({ dir: relay.dir, reach: relay.reach, serve: relay.serves }), ...cmd] : cmd;
  return {
    // The stop signal goes to the whole group. bwrap itself must not die of it, or the box is torn down before the
    // command has ended its own way (a server saving its data). The command gets the signal; a hard one follows.
    cmd: ['/bin/sh', '-c', 'trap "" TERM; exec "$@"', 'sh', BWRAP, ...args, ...remount, '--chdir', o.cwd, '--', ...inner],
    done: () => { if (copy) rmSync(copy, { recursive: true, force: true }); },
  };
}
