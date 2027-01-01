/**
 * The same box on Linux, made with bubblewrap. Unlike the macOS profile it is a list of what is there, not of what is
 * closed: the programs of the system, the app's libraries, this build, and nothing else of the machine. No network but
 * its own loopback, its own process list, no capabilities.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdtempSync, readdirSync, readlinkSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { BuildPaths } from '../contracts/index.ts';
import { HARNESS_ROOT, HarnessError } from '../core/index.ts';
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

/**
 * `own`: a folder of the harness that no command sees, for what it makes for one box. `reads`: folders beside `cwd` the
 * command needs; of this build nothing else is there. `readOnly`: `cwd` itself is not written.
 */
export interface BoxSpec { paths: BuildPaths; cwd: string; writable: string[]; temp: string; own: string; reads?: string[]; readOnly?: boolean }

const inside = (folder: string, path: string): boolean => path === folder || path.startsWith(`${folder}/`);

/**
 * bubblewrap follows links in what it is told to mount, and a boxed command can leave links where it may write. So a
 * folder is mounted only when it lies where its name says. False: it is not there.
 */
function straight(path: string, bases: string[]): boolean {
  const is = lstatSync(path, { throwIfNoEntry: false });
  if (!is) return false;
  const base = bases.find((b) => inside(b, path)) ?? dirname(path); // above it nothing is written from a box
  if (is.isSymbolicLink() || realpathSync(path) !== join(realpathSync(base), relative(base, path))) {
    throw new HarnessError('did-not-run', `The command was not run: ${path} leads elsewhere through a link.`);
  }
  return true;
}

/** The history of a folder: it holds what the folder itself must not show (the tests that judge a screen). */
function noHistory(folder: string): string[] {
  const git = join(folder, '.git');
  const is = lstatSync(git, { throwIfNoEntry: false });
  if (is?.isSymbolicLink()) throw new HarnessError('did-not-run', `The command was not run: ${git} is a link.`);
  return !is ? [] : is.isDirectory() ? ['--tmpfs', git, '--remount-ro', git] : ['--ro-bind', '/dev/null', git];
}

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

const inner = (cmd: string[], relay?: { dir: string } & Ports): string[] =>
  (relay ? [process.execPath, INSIDE, JSON.stringify({ dir: relay.dir, reach: relay.reach, serve: relay.serves }), ...cmd] : cmd);

/** Later lines win, so the order is: what may be read, opened again for writing, closed for good. */
export function linuxBox(cmd: string[], o: BoxSpec, relay?: { dir: string } & Ports): Box {
  const { paths, cwd } = o;
  const there = (path: string): boolean => straight(path, [cwd, paths.root, o.temp]);
  straight(cwd, [paths.root]);
  // what lies inside a writable `cwd` is written through it: a mount of its own would follow a link the command left there
  const writable = o.writable.filter((p) => there(p) && (o.readOnly || !inside(cwd, p)));
  // not harness/config, nor anything else of the repository
  const fixed = [join(HARNESS_ROOT, 'node_modules'), join(HARNESS_ROOT, 'template'), INSIDE, paths.template, paths.libraries];
  const reads = (o.reads ?? []).filter((p) => there(p) && ![cwd, ...fixed].some((f) => inside(f, p)));
  const theme = themeNames(paths.libraries, o.own);
  const args = [
    ...base(),
    ...fixed.flatMap(read),
    // of this build only what the command needs: live, staging, the other copies and the harness's state are not there at all
    '--tmpfs', paths.root, ...reads.flatMap(read),
    '--bind', o.temp, o.temp, o.readOnly ? '--ro-bind' : '--bind', cwd, cwd,
    ...[...writable, ...(relay ? [relay.dir] : [])].flatMap((p) => ['--bind', p, p]),
    ...theme.args,
    ...[cwd, ...reads].flatMap((p) => [...noHistory(p), ...noKeys(p, true)]),
    ...[paths.template, join(HARNESS_ROOT, 'template')].flatMap((p) => noKeys(p, false)),
    '--remount-ro', paths.root, '--remount-ro', '/', // the empty ground all of this stands on: a write there fails instead of vanishing
  ];
  return {
    // a stop asks the command and never bwrap, which would take the box down at once (askBoxedGroup)
    cmd: [BWRAP, ...args, '--chdir', cwd, '--', ...inner(cmd, relay)],
    done: () => {
      if (theme.made) rmSync(theme.made, { recursive: true, force: true });
      const out = join(cwd, '.out'); // the harness writes there next
      if (lstatSync(out, { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(out, { force: true });
    },
  };
}

/**
 * A filter of system calls (seccomp) that refuses a netlink socket. Over one, Chromium asks which networks there are, finds
 * only the loopback and tells every page that it is offline: an app then sends no call at all. Refused, it takes the machine
 * to be online, and `setOffline` of a test still works. Null on a processor this is not written for.
 */
function noNetlink(): Buffer | null {
  const on = { x64: [0xc000003e, 41], arm64: [0xc00000b7, 198] }[process.arch as string]; // its name in the kernel, and the number of socket()
  if (!on) return null;
  const LOAD = 0x20; const IS = 0x15; const END = 0x06; const AF_NETLINK = 16;
  const steps = [ // what it does, how many steps to skip if so and if not, the value
    [LOAD, 0, 0, 4], [IS, 0, 5, on[0]!], [LOAD, 0, 0, 0], [IS, 0, 3, on[1]!], [LOAD, 0, 0, 16], [IS, 0, 1, AF_NETLINK],
    [END, 0, 0, 0x00050000 + 97], [END, 0, 0, 0x7fff0000], // the error "address family not supported"; allowed
  ] as const;
  return Buffer.concat(steps.map(([code, yes, no, value]) => {
    const step = Buffer.alloc(8);
    step.writeUInt16LE(code, 0); step.writeUInt8(yes, 2); step.writeUInt8(no, 3); step.writeUInt32LE(value, 4);
    return step;
  }));
}

/**
 * The box of the test browser. Test code holds the whole browser: it opens files, calls ports and saves downloads with
 * it. So nothing of the build is there, its profile lies in the box's own /tmp, and it reaches only the app it is for.
 */
export function browserBox(cmd: string[], o: { paths: BuildPaths; own: string; reads?: string[] }, relay?: { dir: string } & Ports): Box {
  const reads = o.reads ?? [];
  const wide = reads.find((p) => [homedir(), HARNESS_ROOT, o.paths.root].some((closed) => inside(realpathSync(p), closed)));
  if (wide) throw new HarnessError('did-not-run', `The test browser was not started: its program lies in ${wide}, which holds more than the browser. Put it in a folder of its own.`);
  const args = [
    ...base(), ...[join(HARNESS_ROOT, 'node_modules'), INSIDE, ...reads].flatMap(read),
    ...(relay ? ['--bind', relay.dir, relay.dir] : []), '--remount-ro', '/',
  ];
  const rest = [...args, '--chdir', '/tmp', '--', ...inner(cmd, relay)];
  const filter = noNetlink();
  if (!filter) return { cmd: [BWRAP, ...rest], done: () => undefined };
  const file = join(mkdtempSync(join(o.own, 'f-')), 'filter');
  writeFileSync(file, filter);
  // bubblewrap takes the filter from an open file; the shell opens it and becomes bubblewrap
  return { cmd: ['/bin/sh', '-c', 'exec 9<"$0" && exec "$@"', file, BWRAP, '--seccomp', '9', ...rest], done: () => rmSync(dirname(file), { recursive: true, force: true }) };
}
