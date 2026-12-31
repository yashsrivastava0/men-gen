/** The live repository: the only thing the preview runs. Its head moves here and nowhere else (design 4.12, 4.14). */
import { mkdir } from 'node:fs/promises';
import type { PublicationRecord } from '../contracts/index.ts';
import { HarnessError, redact } from '../core/index.ts';
import { hasGit, headOf, type GitRun } from './git.ts';

export async function initRepository(git: GitRun, dir: string): Promise<void> {
  await mkdir(dir, { recursive: true });
  if (!(await hasGit(dir))) await git(dir, ['init', '--quiet', '--initial-branch=main', '--template=']);
}

export async function initLive(git: GitRun, live: string): Promise<void> {
  await initRepository(git, live);
  const head = await git(live, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { mayFail: true });
  if (head.code !== 0) await git(live, ['commit', '--quiet', '--allow-empty', '--no-verify', '-m', 'Start of the app']);
}

export async function commit(git: GitRun, dir: string, message: string, trailers: Record<string, string>): Promise<string> {
  const lines = Object.entries(trailers).map(([k, v]) => `${k}: ${v.replace(/\s+/g, ' ').trim()}`);
  const text = redact([message.trim(), ...(lines.length > 0 ? ['', ...lines] : [])].join('\n'));
  await git(dir, ['commit', '--quiet', '--allow-empty', '--no-verify', '--cleanup=verbatim', '-F', '-'], { stdin: `${text}\n` });
  return headOf(git, dir);
}

/** Only forward: the new commit must stand on the one live is at. */
export async function moveLive(git: GitRun, live: string, fromDir: string, to: string): Promise<void> {
  const head = await headOf(git, live);
  await git(fromDir, ['cat-file', '-e', `${to}^{commit}`]);
  await git(live, ['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', `file://${fromDir}`, to]);
  const forward = await git(live, ['merge-base', '--is-ancestor', head, to], { mayFail: true });
  if (forward.code !== 0) throw new HarnessError('conflict', `Live is at ${head.slice(0, 8)}, and ${to.slice(0, 8)} was not made on top of it. Live was not moved.`);
  await git(live, ['reset', '--quiet', '--hard', to]);
}

/** Files and head as that commit has them; the libraries link and build output stay. */
export async function restoreLive(git: GitRun, live: string, to: string): Promise<void> {
  await git(live, ['reset', '--quiet', '--hard', to]);
  await git(live, ['clean', '-ffdxq', '-e', '/node_modules', '-e', '.out']);
}

export async function revertLiveTo(git: GitRun, live: string, to: string, message: string): Promise<string> {
  await git(live, ['read-tree', '--reset', '-u', to]);
  return commit(git, live, message, { 'Content-Of': to });
}

/** The newest version whose tasks are finished. Workers never see one that may still be taken back (rule A8). */
export async function recordedCommit(git: GitRun, live: string, publications: PublicationRecord[]): Promise<string> {
  const last = publications.at(-1);
  // `verified` is never taken back, and its tasks are marked done before `recorded` is written: what starts then must see them
  if (last && (last.state === 'committed' || last.state === 'activated')) return last.previous_commit;
  return headOf(git, live);
}
