/**
 * Builds the Studio page (harness/studio) with Vite into studio/dist, and only when its sources or the lock file have
 * changed. It builds beside dist and renames, so a half-built page is never served.
 */
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists, HARNESS_ROOT, HarnessError, listFiles, messageOf } from '../core/index.ts';

export interface PrepareOptions {
  /** the folder of the page's sources */
  root?: string;
  /** the lock file whose change means other libraries */
  lock?: string;
  log?(line: string): void;
  /** builds `root` into `outDir`; Vite unless a test brings its own */
  bundle?(root: string, outDir: string): Promise<void>;
}

const WORK = '.build-';
const STALE_MS = 10 * 60_000;

async function viteBuild(root: string, outDir: string): Promise<void> {
  const mode = process.env.NODE_ENV; // Vite sets it, and the app's own processes must not inherit that
  try {
    const { build } = await import('vite');
    await build({ configFile: join(root, 'vite.config.ts'), envDir: false, logLevel: 'error', build: { outDir, emptyOutDir: true } });
  } finally {
    if (mode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = mode;
  }
}

async function stampOf(root: string, lock: string): Promise<string> {
  const hash = createHash('sha256');
  const files = (await listFiles(root, ['node_modules', 'dist', '.DS_Store'])).filter((f) => !f.startsWith(WORK));
  for (const file of [...files.map((f) => [f, join(root, f)] as const), ['lock', lock] as const]) {
    const bytes = await readFile(file[1]).catch(() => Buffer.alloc(0));
    hash.update(`${file[0]}\0${bytes.length}\0`).update(bytes);
  }
  return hash.digest('hex');
}

/** Answers the folder to serve. */
export async function prepareStudio(o: PrepareOptions = {}): Promise<string> {
  const root = o.root ?? join(HARNESS_ROOT, 'studio');
  const dist = join(root, 'dist');
  const stamp = await stampOf(root, o.lock ?? join(HARNESS_ROOT, 'pnpm-lock.yaml'));
  const current = async () => await exists(join(dist, 'index.html')) && (await readFile(join(dist, '.stamp'), 'utf8').catch(() => '')) === stamp;
  if (await current()) return dist;
  o.log?.('Preparing Studio (first start only, under a minute)...');
  for (const name of await readdir(root).catch(() => [])) { // left by a start that was killed
    if (name.startsWith(WORK) && Date.now() - ((await stat(join(root, name)).catch(() => null))?.mtimeMs ?? Date.now()) > STALE_MS) {
      await rm(join(root, name), { recursive: true, force: true });
    }
  }
  let work = '';
  try {
    work = await mkdtemp(join(root, WORK));
    const out = join(work, 'dist'); // named dist, so git ignores it
    await (o.bundle ?? viteBuild)(root, out);
    if (!(await exists(join(out, 'index.html')))) throw new HarnessError('studio_build', 'no index.html came out');
    await writeFile(join(out, '.stamp'), stamp);
    await mkdir(join(work, 'old'));
    await rename(dist, join(work, 'old', 'dist')).catch(() => {}); // none yet
    await rename(out, dist).catch(async (error: unknown) => {
      if (!(await current())) throw error; // else another start was faster
    });
    return dist;
  } catch (error) {
    throw new HarnessError('studio_build', `Studio could not be prepared, because building its page failed: ${messageOf(error).split('\n')[0]}. Run pnpm install in harness/ and start again.`);
  } finally {
    if (work) await rm(work, { recursive: true, force: true });
  }
}
