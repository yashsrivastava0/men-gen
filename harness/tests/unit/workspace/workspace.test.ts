import { chmod, lstat, readFile, readlink, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exists, sha256 } from '../../../src/core/index.ts';
import { createGit } from '../../../src/workspace/git.ts';
import { recordedCommit } from '../../../src/workspace/live.ts';
import { newWorkspace, put, task } from './setup.ts';

vi.setConfig({ testTimeout: 90_000, hookTimeout: 60_000 }); // real git and real processes, also on a busy machine

let b: Awaited<ReturnType<typeof newWorkspace>>;
beforeEach(async () => { b = await newWorkspace(); });
afterEach(async () => { await b.processes.killAll(); await b.state.flush(); await b.remove(); });
const text = (dir: string, path: string) => readFile(join(dir, path), 'utf8');

describe('copies (design 4.9)', () => {
  it('a screen copy has the app and the libraries, no tests, and no path back to live', async () => {
    const copy = await b.workspace.makeCopy(task('tsk_1'));
    expect(await text(copy, 'app/[id].tsx')).toBe('route');
    expect(await exists(join(copy, 'tests'))).toBe(false);
    expect((await lstat(join(copy, 'node_modules'))).isSymbolicLink()).toBe(true);
    expect(await text(copy, '.git/config')).not.toContain('remote');
    expect(await exists(join(copy, '.git/FETCH_HEAD'))).toBe(false);
    const writer = await b.workspace.makeCopy(task('tsk_2', { role: 'test-writer' }));
    expect(await text(writer, 'tests/SCR-001/a.spec.ts')).toBe('secret test');
  });

  it('a sync brings everything outside the lease up to date and leaves leased files alone', async () => {
    const t = task('tsk_1');
    const copy = await b.workspace.makeCopy(t);
    await put(copy, { 'frontend/screens/SCR-001/Screen.tsx': 'my work', 'shared/rules/index.ts': 'touched by a shell', 'shared/stray.ts': 'x' });
    await rm(join(b.paths.live, 'shared/old.ts'));
    await put(b.paths.live, { 'shared/rules/index.ts': 'v2', 'shared/new.ts': 'new', 'frontend/screens/SCR-001/Screen.tsx': 'live has another' });
    const second = await b.workspace.commitAll(b.paths.live, 'Second', {});
    expect(await b.workspace.syncCopy(t)).toBe(second);
    expect(await text(copy, 'frontend/screens/SCR-001/Screen.tsx')).toBe('my work');
    expect(await text(copy, 'shared/rules/index.ts')).toBe('v2');
    expect(await text(copy, 'shared/new.ts')).toBe('new');
    for (const gone of ['shared/old.ts', 'shared/stray.ts', 'tests']) expect(await exists(join(copy, gone))).toBe(false);
    expect(await b.workspace.head(copy)).toBe(second);
  });

  it('a hook and a filter planted in a copy never run', async () => {
    const copy = await b.workspace.makeCopy(task('tsk_1'));
    const mark = join(b.base, 'planted');
    await put(copy, { '.git/hooks/pre-commit': `#!/bin/sh\ntouch ${mark}\n`, '.git/hooks/post-commit': `#!/bin/sh\ntouch ${mark}\n`,
      '.git/config': `[core]\n\tfsmonitor = "touch ${mark}"\n[filter "x"]\n\tclean = touch ${mark}; cat\n`, '.gitattributes': '* filter=x\n', 'shared/rules/index.ts': 'changed' });
    for (const hook of ['pre-commit', 'post-commit']) await chmod(join(copy, '.git/hooks', hook), 0o755);
    await b.workspace.commitAll(copy, 'Work', {});
    expect(await exists(mark)).toBe(false);
  });

  it('a folder without its own .git is refused, never the repository above it', async () => {
    await expect(b.workspace.head(b.paths.root)).rejects.toMatchObject({ code: 'no_repository' });
  });
});

describe('staging and live (design 4.12)', () => {
  it('recorded files go through staging into live, and an old version comes back as a new commit', async () => {
    const copy = await b.workspace.makeCopy(task('tsk_1'));
    await put(copy, { 'frontend/screens/SCR-001/Screen.tsx': 'done', 'shared/rules/index.ts': 'not on the list' });
    await b.workspace.resetStaging(b.first);
    await b.workspace.applyFiles(copy, b.paths.staging, [
      { path: 'frontend/screens/SCR-001/Screen.tsx', action: 'write', sha256: sha256('done') }, { path: 'shared/old.ts', action: 'delete', sha256: null }]);
    const made = await b.workspace.commitAll(b.paths.staging, 'Screen', { 'Task-ID': 'tsk_1' });
    await b.workspace.moveLive(b.paths.staging, made);
    expect(await b.workspace.head(b.paths.live)).toBe(made);
    expect(await text(b.paths.live, 'frontend/screens/SCR-001/Screen.tsx')).toBe('done');
    expect(await text(b.paths.live, 'shared/rules/index.ts')).toBe('v1');
    expect(await b.workspace.changedPaths(b.paths.live, b.first, made)).toEqual([
      { path: 'frontend/screens/SCR-001/Screen.tsx', action: 'write' }, { path: 'shared/old.ts', action: 'delete' }]);
    const back = await b.workspace.revertLiveTo(b.first, 'Back to the first version');
    expect(back).not.toBe(b.first);
    expect(await b.workspace.changedPaths(b.paths.live, b.first, back)).toEqual([]);
    expect(await text(b.paths.live, 'shared/old.ts')).toBe('old');
    expect(await b.workspace.showFile(b.paths.live, made, 'app/[id].tsx')).toBe('route');
    expect(await b.workspace.showFile(b.paths.live, made, 'shared/old.ts')).toBeNull();
  });

  it('staging made again empties no folder that a link in place of .out leads to', async () => {
    await b.workspace.resetStaging(b.first);
    await put(b.paths.root, { 'state/kept.json': 'STATE' });
    await rm(join(b.paths.staging, '.out'), { recursive: true, force: true });
    await symlink('../state', join(b.paths.staging, '.out'));
    await b.workspace.resetStaging(b.first);
    expect(await text(b.paths.root, 'state/kept.json')).toBe('STATE');
    expect(await exists(join(b.paths.staging, '.out'))).toBe(false);
  });

  it('a link, or a file changed after it was recorded, is never published', async () => {
    const copy = await b.workspace.makeCopy(task('tsk_1'));
    await b.workspace.resetStaging(b.first);
    await symlink('/etc/hosts', join(copy, 'frontend/screens/SCR-001/hosts.ts'));
    const apply = (path: string, sha: string | null) => b.workspace.applyFiles(copy, b.paths.staging, [{ path, action: 'write', sha256: sha }]);
    await expect(apply('frontend/screens/SCR-001/hosts.ts', null)).rejects.toMatchObject({ code: 'outside_lease' });
    await expect(apply('frontend/screens/SCR-001/Screen.tsx', sha256('other'))).rejects.toMatchObject({ code: 'stale_file' });
  });
});

describe('which version a new copy is made from (rule A8)', () => {
  it('the one before while a preview is still on trial, the new one from the moment it is verified', async () => {
    const head = await b.workspace.head(b.paths.live);
    const line = (state: string) => ({ id: 'pub_9', state, tasks: [], commit: head, previous_commit: 'before', revision: null, app_version: null, at: '' });
    const seen: string[] = [];
    for (const state of ['committed', 'activated', 'verified', 'recorded']) {
      seen.push(await createGit(b.processes).session((git) => recordedCommit(git, b.paths.live, [line(state) as never])));
    }
    expect(seen).toEqual(['before', 'before', head, head]);
  });
});

describe('leftovers of a crash (design 4.9)', () => {
  it('puts live back to its recorded commit, removes locks, half copies and foreign folders', async () => {
    const keep = task('tsk_keep');
    await b.state.saveTask(keep);
    const kept = await b.workspace.makeCopy(keep);
    await b.workspace.makeCopy(task('tsk_gone'));
    await b.state.addPublication({ id: 'pub_1', state: 'recorded', tasks: [], commit: b.first, previous_commit: b.first, revision: null, app_version: null, at: '' });
    await put(b.paths.live, { 'shared/rules/index.ts': 'moved, but never written down' });
    await b.workspace.commitAll(b.paths.live, 'Half a publish', {});
    await put(b.paths.live, { '.git/index.lock': '', 'shared/rules/index.ts': 'half written' });
    await put(b.paths.work, { '.making-tsk_x/a': 'half' });
    await put(b.paths.trial, { 'slot-1/a': 'dirty' });
    await b.workspace.cleanLeftovers([keep]);
    expect(await b.workspace.head(b.paths.live)).toBe(b.first);
    expect(await text(b.paths.live, 'shared/rules/index.ts')).toBe('v1');
    expect(await exists(kept)).toBe(true);
    for (const gone of [join(b.paths.work, 'tsk_gone'), join(b.paths.work, '.making-tsk_x'), join(b.paths.trial, 'slot-1')]) expect(await exists(gone)).toBe(false);
    expect(b.state.leases.holderOf('frontend/screens/scr-001/Screen.tsx')).toBe('tsk_keep');
  });
});

it('an app opened from another checkout of the harness gets the libraries of this one, in live and in open copies', async () => {
  const keep = task('tsk_keep');
  await b.state.saveTask(keep);
  const kept = await b.workspace.makeCopy(keep);
  for (const dir of [b.paths.live, kept]) {
    await rm(join(dir, 'node_modules'), { recursive: true, force: true });
    await symlink('/somewhere/else/template/node_modules', join(dir, 'node_modules'));
  }
  await b.workspace.cleanLeftovers([keep]);
  for (const dir of [b.paths.live, kept]) expect(await readlink(join(dir, 'node_modules'))).toBe(b.paths.libraries);
});

it('makes a copy of about 1000 files', async () => {
  await put(b.paths.live, Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`shared/many/${i % 40}/f${i}.ts`, `export const n = ${i};\n`.repeat(40)])));
  await b.workspace.commitAll(b.paths.live, 'Many', {});
  const from = performance.now();
  const copy = await b.workspace.makeCopy(task('tsk_1'));
  const made = performance.now();
  await b.workspace.syncCopy(task('tsk_1'));
  console.log(`makeCopy of 1005 files: ${Math.round(made - from)} ms, syncCopy: ${Math.round(performance.now() - made)} ms`);
  expect(await exists(join(copy, 'shared/many/39/f999.ts'))).toBe(true);
});
