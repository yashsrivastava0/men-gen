/** One web export of an app folder (design 7.14). The key is the hash of its sources, so an unchanged app is not built again. */
import { constants } from 'node:fs';
import { cp, mkdir, readFile, readdir, readlink, realpath, rename, rm, stat, symlink, utimes } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import {
  HarnessError, SerialQueue, copyFromBox, exists, hasBoxFile, inBoxFolder, isSmallMachine, listFiles, moveIntoBox, newId, placesOf, readBoxBytes, readBoxFile, removeBoxPath, seatsFor, sha256,
  sha256File, waitForPlace, writeBoxFile,
} from '../core/index.ts';
import { parseBuildErrors } from './build-errors.ts';
import { clean, problem } from './common.ts';
import type { TrialDeps } from './common.ts';
import type { BuiltApp, Problem } from './types.ts';

export type BuildMode = 'test' | 'preview';
export interface BuildOptions { signal?: AbortSignal; lowPriority?: boolean; mode?: BuildMode }
export type BuildResult = { ok: true; app: BuiltApp } | { ok: false; problems: Problem[] };

const KEEP = 32; // about 8 MB each; the copies of one gate batch must not push out what the next one asks for
const KEEP_METRO = 6; // one for each bench and each name the app has had
const MARK = '.out/web.key'; // the sources .out/web was made from
const LIMIT_MS = 600_000;
/** For the whole computer: a cold bundle takes 2.5 GB and more, a warm one a tenth of a minute, so they take turns. */
const BUNDLERS = isSmallMachine() ? 1 : 2;
const SKIP = ['node_modules', '.git', '.out', '.expo', 'dist'];
const NOT_IN_THE_APP = /^(tests|spec|backend)\//;
/** Nor the server's own code: metro.config.js shuts these folders out, so new calls or demo rows need no new bundle. */
const NOT_IN_THE_BUNDLE = /^(tests|spec|backend|shared\/(calls|demo)|runtime\/(server|testing))\//;

/** Of all the running app is made of, its server too; with `NOT_IN_THE_BUNDLE` of the web bundle alone. */
export async function sourceKey(appDir: string, mode: BuildMode, not = NOT_IN_THE_APP): Promise<string> {
  const files = (await listFiles(appDir, SKIP)).filter((f) => !not.test(f));
  const lines = await Promise.all(files.map(async (f) => `${f} ${await sha256File(join(appDir, f))}`));
  return sha256([mode, ...lines].join('\n')).slice(0, 24);
}

/**
 * What `app.config.ts` reads. Metro keeps it inside a cached file of its own, so a cache from before a change of the
 * app's name or permission texts would put the old ones into the build.
 */
async function appSettings(appDir: string): Promise<string> {
  const read = (path: string): Promise<string> => readFile(join(appDir, path), 'utf8').catch(() => '');
  const files = await Promise.all(['app.config.ts', 'metro.config.js', 'babel.config.js', 'package.json', 'shared/generated/phone.json'].map(read));
  const model = await read('shared/model/app.json');
  let app = model;
  try { app = JSON.stringify((JSON.parse(model) as { app?: unknown }).app ?? null); } catch { /* not there yet */ }
  const pictures = await Promise.all(['icon', 'splash'].map((name) => exists(join(appDir, `shared/generated/brand/${name}.png`))));
  return sha256(JSON.stringify([files, app, pictures]));
}

/** The bundler replaces this name by its value and keeps the result under the file's text alone: see `lay`. */
const MODE = 'EXPO_PUBLIC_MDE_MODE';

/**
 * Lays an app's sources on the bench, the one folder where every copy of the app is bundled. The bundler keeps its work by each
 * file's place relative to the folder, and a fresh copy, at another depth or for another mode, took a minute instead of seconds:
 * the two empty apps that new tests are tried on cost six minutes (2027-01-01). A file is written only when it changed.
 */
async function lay(appDir: string, bench: string, mode: BuildMode): Promise<void> {
  await mkdir(bench, { recursive: true });
  const files = (await listFiles(appDir, SKIP)).filter((f) => !NOT_IN_THE_BUNDLE.test(f));
  const wanted = new Set(files);
  for (const old of await listFiles(bench, SKIP)) if (!wanted.has(old)) await removeBoxPath(bench, old);
  await Promise.all(files.map(async (f) => {
    let data = await readBoxBytes(appDir, f).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ELOOP' || error.code === 'ENOTDIR') return null; throw error; });
    if (!data) return removeBoxPath(bench, f); // a link: what it leads to may be closed to the app
    // the line says the mode, so that what was kept for the other mode does not fit
    if (/\.[jt]sx?$/.test(f) && data.includes(MODE)) data = Buffer.concat([data, Buffer.from(`\n// bundled for: ${mode}\n`)]);
    const old = await readBoxBytes(bench, f).catch(() => null);
    if (!old?.equals(data)) await writeBoxFile(bench, f, data);
  }));
  const libraries = await realpath(join(appDir, 'node_modules'));
  const link = join(bench, 'node_modules');
  if ((await readlink(link).catch(() => null)) === libraries) return;
  await rm(link, { recursive: true, force: true });
  await symlink(libraries, link);
}

/**
 * A second bench starts from a copy of the first one's cache. Without the results of `require.context`: the router's list
 * of screens names the folder it was made in, and a shared one would export another copy's screens.
 */
export async function keepSeed(cache: string, seed: string): Promise<void> {
  if (await exists(seed)) return;
  const half = `${seed}.${process.pid}.half`;
  await rm(half, { recursive: true, force: true });
  await mkdir(dirname(seed), { recursive: true });
  await copyFromBox(cache, '', half);
  for (const file of await listFiles(half, [])) {
    if ((await readFile(join(half, file))).includes('"contextParams":{')) await rm(join(half, file));
  }
  await rename(half, seed).catch(() => rm(half, { recursive: true, force: true })); // another build was first
}

export function createBuildWeb(deps: TrialDeps, onOutput: (appDir: string, text: string) => void) {
  const { paths, processes, workspace, state, config } = deps;
  const cache = join(paths.trial, 'builds');
  const perFolder = new Map<string, SerialQueue>();
  /** By key: folders with the same sources that ask at the same time wait for one export, then copy it. */
  const exporting = new Map<string, Promise<void>>();
  const home = join(paths.root, 'bundler'); // outside trial/, which a resume empties: its work stays good
  const benches = new Set<number>(); // in use

  async function onBench<T>(o: BuildOptions, use: (bench: string) => Promise<T>): Promise<T> {
    const turn = await waitForPlace(placesOf('bundles'), BUNDLERS, { what: 'a web bundle', lookAgainMs: 250, ...(o.signal ? { signal: o.signal } : {}) });
    let n = 1;
    while (benches.has(n)) n += 1;
    benches.add(n);
    try {
      return await use(join(home, `bench-${n}`));
    } finally {
      benches.delete(n);
      await turn.release();
    }
  }

  async function build(appDir: string, o: BuildOptions): Promise<BuildResult> {
    o.signal?.throwIfAborted();
    const mode = o.mode ?? (appDir === paths.staging || appDir === paths.live ? 'preview' : 'test');
    const key = await sourceKey(appDir, mode, NOT_IN_THE_BUNDLE);
    const webDir = join(appDir, '.out', 'web');
    const app: BuiltApp = { dir: appDir, webDir, key: await sourceKey(appDir, mode) };
    while (exporting.has(key)) await exporting.get(key);
    o.signal?.throwIfAborted();
    let free = (): void => {};
    exporting.set(key, new Promise<void>((done) => { free = done; })); // claimed before anything else is awaited
    try {
      return await make(app, key, mode, o);
    } finally {
      exporting.delete(key);
      free();
    }
  }

  async function make(app: BuiltApp, key: string, mode: BuildMode, o: BuildOptions): Promise<BuildResult> {
    const { dir: appDir } = app;
    // the app's own code writes .out from inside its box: no link there is followed (core/box-files.ts)
    const isBuilt = (): Promise<boolean> => hasBoxFile(appDir, '.out/web/index.html');
    const here = await readBoxFile(appDir, MARK).catch(() => '');
    if (here === key && (await isBuilt())) return { ok: true, app };
    await removeBoxPath(appDir, MARK);
    await removeBoxPath(appDir, '.out/web');
    await inBoxFolder(appDir, '.out', async () => undefined, { make: true });
    const kept = join(cache, key);
    if (await exists(join(kept, 'index.html'))) {
      await utimes(kept, new Date(), new Date());
      await give(kept, appDir, key);
      return { ok: true, app };
    }

    if (!(await exists(join(appDir, 'node_modules')))) await workspace.linkLibraries(appDir);
    const expo = join(appDir, 'node_modules', '.bin', 'expo');
    if (!(await exists(expo))) {
      return { ok: false, problems: [problem('build', 'did-not-run: the app libraries are not installed. Run the install in template/ first')] };
    }
    const settings = await appSettings(appDir);
    return onBench(o, async (bench) => {
      await lay(appDir, bench, mode);
      const caches = join(home, 'cache');
      const metro = join(caches, sha256(`${bench}\n${settings}`).slice(0, 16));
      const seed = join(home, 'seed', sha256(settings).slice(0, 16));
      // a cold build takes 40 CPU seconds and 2 GB, one from a warm cache a tenth of that (S9)
      if (!(await exists(metro)) && (await exists(seed))) await copy(seed, metro);
      await mkdir(metro, { recursive: true });
      await utimes(metro, new Date(), new Date());
      await prune(caches, KEEP_METRO);
      await inBoxFolder(bench, '.out', (at) => rm(join(at, 'web'), { recursive: true, force: true }), { make: true });
      // CI is set for every child process by default; Metro must not see it (design 3.10)
      // each bundler gets a share of the cores (design 4.5): with one per core, builds side by side took 3 GB each
      const workers = Math.max(2, Math.ceil(availableParallelism() / (seatsFor(config.settings.trials.max, 2) + 1)));
      const result = await processes.run([join(bench, 'node_modules', '.bin', 'expo'), 'export', '--platform', 'web', '--output-dir', '.out/web', '--source-maps', '--max-workers', String(workers)], {
        cwd: bench, timeoutMs: LIMIT_MS, sandbox: 'model-code', reads: [await realpath(join(bench, 'node_modules'))], writable: [metro],
        env: { CI: 'false', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', [MODE]: mode, MDE_METRO_CACHE: metro },
        ...(o.signal ? { signal: o.signal } : {}), ...(o.lowPriority ? { lowPriority: true } : {}),
      });
      o.signal?.throwIfAborted();
      const output = clean(`${result.stdout}\n${result.stderr}`, bench, appDir, paths.root);
      onOutput(appDir, output);
      await writeBoxFile(appDir, '.out/build.txt', output);
      const good = result.code === 0 && (await hasBoxFile(bench, '.out/web/index.html'));
      state.log({ kind: 'trial', result: good ? 'ok' : 'fail', step: 'web build', key, ms: Math.round(result.ms) });
      if (result.timedOut) return { ok: false, problems: [problem('build', `did-not-run: the web build took longer than ${LIMIT_MS / 60_000} minutes`)] };
      if (!good) return { ok: false, problems: parseBuildErrors(output, appDir) };
      await keep(bench, kept);
      await give(kept, appDir, key);
      if (BUNDLERS > 1) await keepSeed(metro, seed).then(() => prune(dirname(seed), KEEP_METRO)).catch(() => undefined); // a speed-up only
      return { ok: true, app };
    });
  }

  /** A kept export becomes the app's own, and the mark says of which sources it is. */
  async function give(kept: string, appDir: string, key: string): Promise<void> {
    const aside = `${kept}.${newId('pub').slice(4)}.out`;
    await copy(kept, aside);
    await moveIntoBox(aside, appDir, '.out/web');
    await writeBoxFile(appDir, MARK, key);
  }

  async function keep(bench: string, kept: string): Promise<void> {
    await mkdir(cache, { recursive: true });
    const half = `${kept}.${process.pid}.half`;
    await copyFromBox(bench, '.out/web', half);
    await rename(half, kept).catch(() => rm(half, { recursive: true, force: true })); // another build with the same key was first
    await prune(cache, KEEP);
  }

  return (appDir: string, o: BuildOptions = {}): Promise<BuildResult> => {
    if (!appDir) throw new HarnessError('harness', 'There is no app folder to build.');
    let queue = perFolder.get(appDir);
    if (!queue) perFolder.set(appDir, (queue = new SerialQueue()));
    return queue.run(() => build(appDir, o));
  };
}

const copy = (from: string, to: string) => cp(from, to, { recursive: true, mode: constants.COPYFILE_FICLONE });

/** Keeps the folders used last. */
async function prune(folder: string, keep: number): Promise<void> {
  const names = await readdir(folder);
  const aged = await Promise.all(names.map(async (n) => ({ n, at: (await stat(join(folder, n)).catch(() => null))?.mtimeMs ?? 0 })));
  for (const old of aged.sort((a, b) => b.at - a.at).slice(keep)) await rm(join(folder, old.n), { recursive: true, force: true });
}
