/** What a crash leaves behind, cleared at every start in the order of design 4.9. The build lock must be held. */
import { readdir, rm } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { BuildPaths, Processes, StateStore, TaskRecord } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import { linkLibraries, removeFolder } from './copies.ts';
import { hasGit, headOf, type GitRun } from './git.ts';
import { restoreLive } from './live.ts';
import { resetStaging } from './staging.ts';

const TEMP_FILE = /\.\d+\.[0-9a-f]{8}\.tmp$/; // what writeAtomic leaves when it is cut off

export async function cleanLeftovers(git: GitRun, o: { paths: BuildPaths; state: StateStore; processes: Processes; openTasks: TaskRecord[] }): Promise<void> {
  const { paths, state } = o;
  // 1. processes that still run
  await o.processes.killLeftovers();
  // 2. git's own lock files: only this harness runs git here, and it holds the build lock
  for (const dir of [paths.live, paths.staging]) await removeGitLocks(join(dir, '.git'));
  // 3. live back to its recorded commit, before anything reads it
  if (await hasGit(paths.live)) {
    await restoreRecorded(git, paths.live, state);
    // the harness was moved, or runs from another checkout: the box shows model code only the libraries of this one
    await linkLibraries(paths.live, paths.libraries);
  }
  // 4. copies and trials nobody needs
  const kept = new Set(o.openTasks.flatMap((t) => [t.id, ...(t.copy ? [basename(t.copy)] : [])]));
  for (const name of await readdir(paths.work).catch(() => [] as string[])) {
    const dir = join(paths.work, name);
    if (!kept.has(name) || !(await hasGit(dir))) await removeFolder(dir);
    else {
      await removeGitLocks(join(dir, '.git'));
      await linkLibraries(dir, paths.libraries);
      for (const file of await listFiles(dir)) if (TEMP_FILE.test(file)) await rm(join(dir, file), { force: true });
    }
  }
  await removeFolder(paths.trial); // slots may be half written; all of it can be built again
  // 5. staging
  if (await hasGit(paths.live) && await hasGit(paths.staging)) {
    await removeFolder(join(paths.staging, '.out'));
    await resetStaging(git, { live: paths.live, staging: paths.staging, commit: await headOf(git, paths.live), libraries: paths.libraries });
  }
  // 6. leases from the records; half publications are finished by the gate
  await state.leases.rebuild(state.tasks());
}

async function restoreRecorded(git: GitRun, live: string, state: StateStore): Promise<void> {
  const last = state.publications().at(-1);
  const head = await git(live, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { mayFail: true });
  if (head.code !== 0) return; // not one commit yet
  const at = head.stdout.trim();
  let target = at;
  if (last) {
    const wanted = last.state === 'rolled_back' ? last.previous_commit : last.commit;
    const same = await git(live, ['diff', '--quiet', wanted, at], { mayFail: true });
    // 1: other content. A rollback may be a new commit with the old content, and that is where live belongs
    if (same.code === 1) target = wanted;
    if (same.code !== 0 && same.code !== 1) state.log({ kind: 'error', result: 'fail', say: `Live does not know the recorded commit ${wanted}.` });
  }
  if (target !== at) {
    await git(live, ['update-ref', `refs/leftover/${at}`, at]); // nothing is lost, only set aside
    state.log({ kind: 'publish', result: 'ok', say: 'Live was put back to its recorded commit after a crash.', from: at, to: target });
  }
  await restoreLive(git, live, target);
}

async function removeGitLocks(dir: string): Promise<void> {
  for (const name of await readdir(dir, { recursive: true }).catch(() => [] as string[])) {
    if (name.endsWith('.lock') && !name.startsWith('objects')) await rm(join(dir, name), { force: true });
  }
}
