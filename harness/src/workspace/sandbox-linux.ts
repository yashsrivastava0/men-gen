/**
 * The same box on Linux, made with bubblewrap. Unlike the macOS profile it is a list of what is there, not of what is
 * closed: the programs of the system, the app's libraries, this build, and nothing else of the machine. No network but
 * its own loopback, its own process list, no capabilities.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdtempSync, readdirSync, readlinkSync, realpathSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BuildPaths } from '../contracts/index.ts';
import { HARNESS_ROOT } from '../core/index.ts';
import type { Ports } from './relay.ts';

const BWRAP = '/usr/bin/bwrap';
const INSIDE = fileURLToPath(new URL('./relay-inside.mjs', import.meta.url));
const TMP_BYTES = String(512 * 2 ** 20); // a tmpfs is memory that `ps` does not count for the command
/** What programs look up: names, fonts, time, shared libraries. No /etc/ssl: its private folder holds keys. */
const ETC = ['ld.so.cache', 'ld.so.conf', 'ld.so.conf.d', 'passwd', 'group', 'nsswitch.conf', 'hosts', 'host.conf', 'localtime', 'timezone', 'locale.alias', 'mime.types', 'services', 'protocols', 'alternatives', 'fonts'];

const read = (path: string): string[] => (existsSync(path) ? ['--ro-bind', path, path] : []);

function base(): string[] {
  const top = ['/bin', '/sbin', '/lib', '/lib32', '/lib64'].filter(existsSync)
    .flatMap((p) => (lstatSync(p).isSymbolicLink() ? ['--symlink', readlinkSync(p), p] : ['--ro-bind', p, p]));
  return [
    '--die-with-parent', '--unshare-all', '--cap-drop', 'ALL', ...read('/usr'), ...top, ...ETC.flatMap((n) => read(join('/etc', n))),
    ...read(realpathSync(process.execPath)),
    '--proc', '/proc',
    // root without capabilities may still write these, and core_pattern would start a program outside the box
    ...['/proc/sys', '/proc/irq', '/proc/bus'].flatMap(read), ...(existsSync('/proc/sysrq-trigger') ? ['--ro-bind', '/dev/null', '/proc/sysrq-trigger'] : []),
    '--dev', '/dev', '--size', TMP_BYTES, '--tmpfs', '/dev/shm', '--size', TMP_BYTES, '--tmpfs', '/tmp',
  ];
}

export function bwrapWorks(): { ok: boolean; why: string } {
  if (!existsSync(BWRAP)) return { ok: false, why: 'bubblewrap is not installed (apt-get install bubblewrap)' };
  const test = spawnSync(BWRAP, [...base(), '/usr/bin/true'], { encoding: 'utf8', env: {} });
  return { ok: test.status === 0, why: test.status === 0 ? '' : `bubblewrap does not work here: ${(test.stderr || String(test.error ?? '')).trim()}` };
}

/** `own`: a folder of the harness that no command sees, for what it makes for one box. */
export interface BoxSpec { paths: BuildPaths; cwd: string; writable: string[]; temp: string; own: string }

const KEYS = /^\.env(\..*)?$/;
const LARGE = new Set(['node_modules', '.git', '.out', '.expo']);
/** Every `.env` file in a folder, covered with an empty one. */
function noKeys(folder: string, deep: boolean): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
    const at = join(folder, e.name);
    if (KEYS.test(e.name)) return e.isFile() || (e.isSymbolicLink() && existsSync(at) && statSync(at).isFile()) ? ['--ro-bind', '/dev/null', at] : [];
    return deep && e.isDirectory() && !LARGE.has(e.name) ? noKeys(at, true) : [];
  });
}

/**
 * Uniwind writes the theme's colour names into its own package while bundling. The box gets a folder of its own there,
 * thrown away after, with its own copy of that one file; the rest of the package stays read only.
 */
function themeNames(libraries: string, own: string): { args: string[]; made: string | null } {
  if (!existsSync(join(libraries, 'uniwind/uniwind.css'))) return { args: [], made: null };
  const from = realpathSync(join(libraries, 'uniwind'));
  const made = mkdtempSync(join(own, 'u-'));
  copyFileSync(join(from, 'uniwind.css'), join(made, 'uniwind.css'));
  return { made, args: ['--bind', made, from, ...readdirSync(from).filter((n) => n !== 'uniwind.css').flatMap((n) => read(join(from, n)))] };
}

export interface Box { cmd: string[]; done(): void }

/** Later lines win, so the order is: what may be read, opened again for writing, closed for good. */
export function linuxBox(cmd: string[], o: BoxSpec, relay?: { dir: string } & Ports): Box {
  const { paths } = o;
  const theme = themeNames(paths.libraries, o.own);
  const git = join(o.cwd, '.git');
  const copies = existsSync(paths.work) ? readdirSync(paths.work).map((n) => join(paths.work, n)).filter((p) => statSync(p, { throwIfNoEntry: false })?.isDirectory()) : [];
  const args = [
    ...base(),
    // not harness/config, nor anything else of the repository
    ...[join(HARNESS_ROOT, 'node_modules'), join(HARNESS_ROOT, 'template'), INSIDE, paths.template, paths.libraries].flatMap(read),
    // of this build only what holds the app: its state, logs and trial caches are not there at all
    '--tmpfs', paths.root, ...[paths.live, paths.inputs, paths.staging, paths.preview, paths.work].flatMap(read),
    ...[o.temp, o.cwd, ...o.writable, ...(relay ? [relay.dir] : [])].flatMap((p) => (existsSync(p) ? ['--bind', p, p] : [])),
    ...theme.args,
    ...(existsSync(git) ? (statSync(git).isDirectory() ? ['--tmpfs', git, '--remount-ro', git] : ['--ro-bind', '/dev/null', git]) : []),
    ...noKeys(o.cwd, true), ...[paths.live, paths.inputs, paths.staging, paths.preview, paths.template, join(HARNESS_ROOT, 'template'), ...copies].filter((p) => p !== o.cwd).flatMap((p) => noKeys(p, false)),
    '--remount-ro', paths.root, '--remount-ro', '/', // the empty ground all of this stands on: a write there fails instead of vanishing
  ];
  const inner = relay ? [process.execPath, INSIDE, JSON.stringify({ dir: relay.dir, reach: relay.reach, serve: relay.serves }), ...cmd] : cmd;
  return {
    // The stop signal goes to the whole group. bwrap itself must not die of it, or the box is torn down before the
    // command has ended its own way (a server saving its data). The command gets the signal; a hard one follows.
    cmd: ['/bin/sh', '-c', 'trap "" TERM; exec "$@"', 'sh', BWRAP, ...args, '--chdir', o.cwd, '--', ...inner],
    done: () => { if (theme.made) rmSync(theme.made, { recursive: true, force: true }); },
  };
}
