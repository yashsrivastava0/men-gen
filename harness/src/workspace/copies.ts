/** One task's own small clone: made, brought up to date, removed (design 4.9). */
import { lstat, mkdir, readlink, rename, rm, symlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { HarnessError, contains, exists } from '../core/index.ts';
import { namesOf, type GitRun } from './git.ts';
import { initRepository } from './live.ts';

const isTest = (path: string): boolean => contains('tests/', path);

export async function linkLibraries(dir: string, libraries: string): Promise<void> {
  if (!(await exists(libraries))) throw new HarnessError('did-not-run', `The libraries are not installed at ${libraries}. Run the install in the template folder first.`);
  const link = join(dir, 'node_modules');
  if ((await readlink(link).catch(() => null)) === libraries) return;
  await rm(link, { recursive: true, force: true });
  await symlink(libraries, link);
}

/** Made under another name and renamed when complete, so a half copy never carries the task's name. */
export async function makeCopy(git: GitRun, o: { source: string; commit: string; target: string; tests: boolean; libraries: string }): Promise<void> {
  const half = join(dirname(o.target), `.making-${o.target.split('/').at(-1)}`);
  await removeFolder(half);
  await removeFolder(o.target);
  await mkdir(dirname(o.target), { recursive: true });
  await initRepository(git, half);
  await takeCommit(git, half, o.source, o.commit);
  await git(half, ['read-tree', o.commit]);
  if (!o.tests) await hideTests(git, half);
  await git(half, ['checkout-index', '--all', '--force', '--quiet', '--index']);
  await linkLibraries(half, o.libraries);
  await rename(half, o.target);
}

/** Every path outside the lease becomes what the source has; leased files are not touched. */
export async function syncCopy(git: GitRun, o: { source: string; commit: string; copy: string; lease: string[]; tests: boolean; libraries: string }): Promise<void> {
  const stays = (path: string): boolean => o.lease.some((l) => contains(l, path)) || (!o.tests && isTest(path));
  await takeCommit(git, o.copy, o.source, o.commit);
  await git(o.copy, ['read-tree', o.commit]);
  if (!o.tests) await hideTests(git, o.copy);
  const changed = namesOf((await git(o.copy, ['ls-files', '-z', '--modified', '--deleted'])).stdout);
  const extra = namesOf((await git(o.copy, ['ls-files', '-z', '--others', '--exclude-standard'])).stdout);
  for (const path of extra) if (!stays(path)) await rm(join(o.copy, path), { recursive: true, force: true });
  const write = [...new Set(changed)].filter((path) => !stays(path));
  if (write.length > 0) await git(o.copy, ['checkout-index', '--force', '--quiet', '--index', '-z', '--stdin'], { stdin: `${write.join('\0')}\0` });
  await linkLibraries(o.copy, o.libraries);
}

/** No `origin` and no FETCH_HEAD: the copy holds no path back to live. */
async function takeCommit(git: GitRun, copy: string, source: string, commit: string): Promise<void> {
  await git(copy, ['fetch', '--quiet', '--depth=1', '--no-tags', '--no-write-fetch-head', `file://${source}`, commit]);
  await git(copy, ['update-ref', 'refs/heads/main', commit]);
}

async function hideTests(git: GitRun, copy: string): Promise<void> {
  const tests = namesOf((await git(copy, ['ls-files', '-z'])).stdout).filter(isTest);
  if (tests.length > 0) await git(copy, ['update-index', '--skip-worktree', '-z', '--stdin'], { stdin: `${tests.join('\0')}\0` });
}

export async function removeFolder(dir: string): Promise<void> {
  if (await lstat(dir).catch(() => null)) await rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}
