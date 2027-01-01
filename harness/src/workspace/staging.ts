/** The gate's copy: made equal to live before each batch, then one task's recorded files after another (design 4.12). */
import { lstat, readFile, readdir, realpath, rm, rmdir } from 'node:fs/promises';
import { dirname, join, sep } from 'node:path';
import type { RecordedFile } from '../contracts/index.ts';
import { HarnessError, appPath, inBoxFolder, removeBoxPath, sha256, writeAtomic } from '../core/index.ts';
import { linkLibraries, removeFolder } from './copies.ts';
import { hasGit, type GitRun } from './git.ts';
import { initRepository } from './live.ts';

export async function resetStaging(git: GitRun, o: { live: string; staging: string; commit: string; libraries: string }): Promise<void> {
  const fill = async (): Promise<void> => {
    await initRepository(git, o.staging);
    await git(o.staging, ['fetch', '--quiet', '--no-tags', '--no-write-fetch-head', `file://${o.live}`, o.commit]);
    await git(o.staging, ['update-ref', 'refs/heads/main', o.commit]);
    await git(o.staging, ['reset', '--quiet', '--hard', o.commit]);
    await git(o.staging, ['clean', '-ffdxq', '-e', '/node_modules', '-e', '.out']);
  };
  if (await hasGit(o.staging)) {
    await fill().catch(async () => { // damaged by a crash: it holds nothing of its own, so make it again
      await removeFolder(o.staging);
      await fill();
    });
  } else {
    await removeFolder(o.staging);
    await fill();
  }
  // a command may have put a link in place of .out: what it leads to is not staging's to empty
  await inBoxFolder(o.staging, '.out', async (at) => {
    for (const name of await readdir(at)) if (name !== 'cache') await removeFolder(join(at, name));
  }).catch(() => removeBoxPath(o.staging, '.out'));
  await linkLibraries(o.staging, o.libraries);
}

/** Only the recorded list, only real files, and only the bytes that were recorded (rule A4). */
export async function applyFiles(fromDir: string, toDir: string, files: RecordedFile[]): Promise<void> {
  const from = await realpath(fromDir);
  const to = await realpath(toDir);
  const writes: { target: string; data: Buffer }[] = [];
  for (const file of files) {
    const path = appPath(file.path);
    if (/^(\.git|node_modules)(\/|$)/i.test(path)) throw new HarnessError('outside_lease', `${path} can never be published.`);
    if (file.action === 'delete') continue;
    const source = join(from, path);
    const is = await lstat(source).catch(() => null);
    if (!is) throw new HarnessError('not_found', `${path} is on the task's list but not in its copy.`);
    if (!is.isFile() || (await realpath(dirname(source))) !== dirname(source)) throw new HarnessError('outside_lease', `${path} is a link, not a file of its own.`);
    const data = await readFile(source);
    if (file.sha256 !== null && sha256(data) !== file.sha256) throw new HarnessError('stale_file', `${path} changed after it was recorded.`);
    writes.push({ target: join(to, path), data });
  }
  for (const file of files) if (file.action === 'delete') await removeFile(to, join(to, appPath(file.path)));
  for (const { target, data } of writes) {
    await insideOnly(to, target);
    await writeAtomic(target, data);
  }
}

async function removeFile(root: string, target: string): Promise<void> {
  await insideOnly(root, target);
  await rm(target, { force: true });
  for (let dir = dirname(target); dir.startsWith(root + sep); dir = dirname(dir)) {
    if (!(await rmdir(dir).then(() => true, () => false))) return; // not empty
  }
}

/** The nearest folder that exists must really lie inside: a linked folder would lead out. */
async function insideOnly(root: string, target: string): Promise<void> {
  let dir = dirname(target);
  while (!(await lstat(dir).catch(() => null))) dir = dirname(dir);
  const real = await realpath(dir);
  if (real !== root && !real.startsWith(root + sep)) throw new HarnessError('outside_lease', `${target} leads out of ${root} through a link.`);
}
