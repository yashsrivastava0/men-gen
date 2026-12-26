/** What changed in the code between a version and the one before it, for the owner. */
import type { BuildPaths, Processes, StateStore } from '../contracts/index.ts';
import { redact } from '../core/index.ts';

const PATCH_MAX = 200_000;
const COMMIT = /^[0-9a-f]{7,64}$/;
export type VersionDiff = { ok: true; version: string; from: string; files: { path: string; added: string; removed: string }[]; patch: string; cut: boolean } | { ok: false; say: string };

export async function versionDiff(o: { paths: BuildPaths; state: StateStore; processes: Pick<Processes, 'run'> }, version: string): Promise<VersionDiff> {
  const all = o.state.publications().filter((p) => p.state !== 'rolled_back');
  const at = all.findLastIndex((p) => p.app_version === version);
  const now = all[at];
  if (!now) return { ok: false, say: `There is no version ${version}.` };
  const before = all.slice(0, at).findLast((p) => p.app_version !== null && p.app_version !== version)?.commit ?? now.previous_commit;
  if (!COMMIT.test(now.commit) || !COMMIT.test(before)) return { ok: false, say: 'There is nothing older to compare with.' };
  const git = (...args: string[]) => o.processes.run(['git', 'diff', '--no-ext-diff', '--no-textconv', '--no-color', ...args, before, now.commit, '--'], { cwd: o.paths.live, timeoutMs: 20_000 });
  const [numbers, patch] = [await git('--numstat'), await git()];
  if (numbers.code !== 0 || patch.code !== 0) return { ok: false, say: 'The comparison did not run. The build log has the reason.' };
  const files = numbers.stdout.split('\n').filter(Boolean).map((line) => {
    const [added = '', removed = '', ...path] = line.split('\t');
    return { path: path.join('\t'), added, removed };
  });
  return { ok: true, version, from: before, files, patch: redact(patch.stdout.slice(0, PATCH_MAX)), cut: patch.stdout.length > PATCH_MAX };
}
