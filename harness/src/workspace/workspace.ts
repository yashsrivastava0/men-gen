/** The one factory for copies and git. Each operation holds the git queue from its first command to its last. */
import { isAbsolute, join } from 'node:path';
import type { BuildPaths, Processes, RoleName, StateStore, TaskRecord, Workspace } from '../contracts/index.ts';
import { HarnessError, appPath } from '../core/index.ts';
import { linkLibraries, makeCopy, removeFolder, syncCopy } from './copies.ts';
import { freeDiskGb } from './disk.ts';
import { createGit, headOf, namesOf, type GitRun } from './git.ts';
import { cleanLeftovers } from './leftovers.ts';
import { commit, initLive, moveLive, recordedCommit, restoreLive, revertLiveTo } from './live.ts';
import { applyFiles, resetStaging } from './staging.ts';

export interface WorkspaceOptions { copyHasTests?: (role: RoleName) => boolean }

/** Nobody who builds or judges a screen gets the tests that judge it (rule B8). The same list as `copyHasTests` in src/roles. */
const NO_TESTS: RoleName[] = ['screen', 'example', 'art-director', 'reviewer', 'fixer'];

export function createWorkspace(paths: BuildPaths, state: StateStore, processes: Processes, o: WorkspaceOptions = {}): Workspace {
  const git = createGit(processes);
  const hasTests = o.copyHasTests ?? ((role: RoleName) => !NO_TESTS.includes(role));
  const copyOf = (task: TaskRecord): string => task.copy ?? join(paths.work, task.id);
  /** `from` is a folder (a change copy) or a commit of live; without it, live's last recorded commit */
  const sourceOf = async (run: GitRun, from?: string): Promise<{ source: string; commit: string }> => {
    if (from === undefined || from === paths.live) return { source: paths.live, commit: await recordedCommit(run, paths.live, state.publications()) };
    if (isAbsolute(from)) return { source: from, commit: await headOf(run, from) };
    return { source: paths.live, commit: from };
  };

  return {
    initLive: () => git.session((run) => initLive(run, paths.live)),
    head: (dir) => git.session((run) => headOf(run, dir)),
    commitAll: (dir, message, trailers) => git.session(async (run) => {
      await run(dir, ['add', '--all']);
      return commit(run, dir, message, trailers);
    }),
    makeCopy: (task, from) => git.session(async (run) => {
      const target = copyOf(task);
      await makeCopy(run, { ...(await sourceOf(run, from)), target, tests: hasTests(task.role), libraries: paths.libraries });
      return target;
    }),
    syncCopy: (task, from) => git.session(async (run) => {
      const source = await sourceOf(run, from);
      await syncCopy(run, { ...source, copy: copyOf(task), lease: task.lease, tests: hasTests(task.role), libraries: paths.libraries });
      return source.commit;
    }),
    removeCopy: (task) => git.session(() => removeFolder(copyOf(task))),
    resetStaging: (to) => git.session((run) => resetStaging(run, { live: paths.live, staging: paths.staging, commit: to, libraries: paths.libraries })),
    applyFiles: (fromDir, toDir, files) => git.session(() => applyFiles(fromDir, toDir, files)),
    moveLive: (fromDir, to) => git.session((run) => moveLive(run, paths.live, fromDir, to)),
    restoreLive: (to) => git.session((run) => restoreLive(run, paths.live, to)),
    revertLiveTo: (to, message) => git.session((run) => revertLiveTo(run, paths.live, to, message)),
    changedPaths: (dir, from, to) => git.session(async (run) => {
      const words = namesOf((await run(dir, ['diff', '--name-status', '--no-renames', '--no-ext-diff', '-z', from, to])).stdout);
      const changed: { path: string; action: 'write' | 'delete' }[] = [];
      for (let i = 0; i + 1 < words.length; i += 2) changed.push({ path: words[i + 1]!, action: words[i] === 'D' ? 'delete' : 'write' });
      return changed;
    }),
    showFile: (dir, at, path) => git.session(async (run) => {
      const found = (await run(dir, ['ls-tree', '-z', '--full-tree', at, '--', appPath(path)])).stdout;
      const blob = /^\d+ blob ([0-9a-f]+)\t/.exec(found)?.[1];
      return blob ? (await run(dir, ['cat-file', 'blob', blob])).stdout : null;
    }),
    tag: (dir, name, at) => git.session(async (run) => {
      const now = await run(dir, ['rev-parse', '--verify', '--quiet', `refs/tags/${name}^{commit}`], { mayFail: true });
      if (now.code === 0 && now.stdout.trim() === at) return;
      if (now.code === 0) throw new HarnessError('conflict', `The version ${name} already exists and is another commit.`);
      await run(dir, ['tag', '--', name, at]);
    }),
    linkLibraries: (dir) => linkLibraries(dir, paths.libraries),
    cleanLeftovers: (openTasks) => git.session((run) => cleanLeftovers(run, { paths, state, processes, openTasks })),
    freeDiskGb: () => freeDiskGb(paths.root),
  };
}
