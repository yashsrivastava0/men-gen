/** One web export of an app folder (design 7.14). The key is the hash of its sources, so an unchanged app is not built again. */
import { constants } from 'node:fs';
import { cp, mkdir, readFile, readdir, rename, rm, stat, utimes } from 'node:fs/promises';
import { join } from 'node:path';
import { HarnessError, SerialQueue, exists, listFiles, sha256, sha256File, writeAtomic } from '../core/index.ts';
import { parseBuildErrors } from './build-errors.ts';
import { clean, problem } from './common.ts';
import type { TrialDeps } from './common.ts';
import type { BuiltApp, Problem } from './types.ts';

export type BuildMode = 'test' | 'preview';
export interface BuildOptions { signal?: AbortSignal; lowPriority?: boolean; mode?: BuildMode }
export type BuildResult = { ok: true; app: BuiltApp } | { ok: false; problems: Problem[] };

const KEEP = 32; // about 8 MB each; the copies of one gate batch must not push out what the next one asks for
const KEEP_METRO = 16; // more than the copies that can be open at once
const LIMIT_MS = 600_000;
const SKIP = ['node_modules', '.git', '.out', '.expo', 'dist'];
const NOT_IN_THE_APP = /^(tests|spec|backend)\//;

export async function sourceKey(appDir: string, mode: BuildMode): Promise<string> {
  const files = (await listFiles(appDir, SKIP)).filter((f) => !NOT_IN_THE_APP.test(f));
  const lines = await Promise.all(files.map(async (f) => `${f} ${await sha256File(join(appDir, f))}`));
  return sha256([mode, ...lines].join('\n')).slice(0, 24);
}

export function createBuildWeb(deps: TrialDeps, onOutput: (appDir: string, text: string) => void) {
  const { paths, processes, workspace, state } = deps;
  const cache = join(paths.trial, 'builds');
  const perFolder = new Map<string, SerialQueue>();
  /** By key: folders with the same sources that ask at the same time wait for one export, then copy it. */
  const exporting = new Map<string, Promise<void>>();

  async function build(appDir: string, o: BuildOptions): Promise<BuildResult> {
    o.signal?.throwIfAborted();
    const mode = o.mode ?? (appDir === paths.staging || appDir === paths.live ? 'preview' : 'test');
    const key = await sourceKey(appDir, mode);
    const webDir = join(appDir, '.out', 'web');
    const app: BuiltApp = { dir: appDir, webDir, key };
    while (exporting.has(key)) await exporting.get(key);
    o.signal?.throwIfAborted();
    let free = (): void => {};
    exporting.set(key, new Promise<void>((done) => { free = done; })); // claimed before anything else is awaited
    try {
      return await make(app, mode, o);
    } finally {
      exporting.delete(key);
      free();
    }
  }

  async function make(app: BuiltApp, mode: BuildMode, o: BuildOptions): Promise<BuildResult> {
    const { dir: appDir, webDir, key } = app;
    const out = join(appDir, '.out');
    const mark = join(out, 'web.key');
    const here = await readFile(mark, 'utf8').catch(() => '');
    if (here === key && (await exists(join(webDir, 'index.html')))) return { ok: true, app };
    await rm(mark, { force: true });
    await rm(webDir, { recursive: true, force: true });
    await mkdir(out, { recursive: true });
    const kept = join(cache, key);
    if (await exists(join(kept, 'index.html'))) {
      await copy(kept, webDir);
      await utimes(kept, new Date(), new Date());
      await writeAtomic(mark, key);
      return { ok: true, app };
    }

    if (!(await exists(join(appDir, 'node_modules')))) await workspace.linkLibraries(appDir);
    const expo = join(appDir, 'node_modules', '.bin', 'expo');
    if (!(await exists(expo))) {
      return { ok: false, problems: [problem('build', 'did-not-run: the app libraries are not installed. Run the install in template/ first')] };
    }
    // one cache for each app folder: a shared one can carry another copy's app/ folder into this export
    const caches = join(paths.trial, 'metro');
    const metro = join(caches, sha256(appDir).slice(0, 16));
    await mkdir(metro, { recursive: true });
    await utimes(metro, new Date(), new Date());
    await prune(caches, KEEP_METRO);
    // CI is set for every child process by default; Metro must not see it (design 3.10)
    const result = await processes.run([expo, 'export', '--platform', 'web', '--output-dir', '.out/web'], {
      cwd: appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', writable: [metro],
      env: { CI: 'false', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', EXPO_PUBLIC_MDE_MODE: mode, MDE_METRO_CACHE: metro },
      ...(o.signal ? { signal: o.signal } : {}), ...(o.lowPriority ? { lowPriority: true } : {}),
    });
    o.signal?.throwIfAborted();
    const output = clean(`${result.stdout}\n${result.stderr}`, appDir, paths.root);
    onOutput(appDir, output);
    await writeAtomic(join(out, 'build.txt'), output);
    const good = result.code === 0 && (await exists(join(webDir, 'index.html')));
    state.log({ kind: 'trial', result: good ? 'ok' : 'fail', step: 'web build', key, ms: Math.round(result.ms) });
    if (result.timedOut) return { ok: false, problems: [problem('build', `did-not-run: the web build took longer than ${LIMIT_MS / 60_000} minutes`)] };
    if (!good) return { ok: false, problems: parseBuildErrors(output, appDir) };
    await writeAtomic(mark, key);
    await keep(webDir, kept);
    return { ok: true, app };
  }

  async function keep(webDir: string, kept: string): Promise<void> {
    await mkdir(cache, { recursive: true });
    const half = `${kept}.${process.pid}.half`;
    await copy(webDir, half);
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
