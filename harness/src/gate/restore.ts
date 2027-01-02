/** Back to an older version, as a new version with the old content (design 8.5, change log, versions, undo). */
import { cp, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { PublicationRecord } from '../contracts/index.ts';
import { HarnessError, exists, readJson, writeAtomic, canonicalJson } from '../core/index.ts';
import { nextVersion, publishStaged } from './publication.ts';
import type { Preview } from './preview.ts';
import { buildAndStart, startScreens } from './steps/build-batch.ts';
import { templateOwned } from './template.ts';
import { publications, verifyLive } from './steps/verify-live.ts';
import type { GateDeps } from './types.ts';

/** These outlive a restore: the change log is history, the backend's upgrades only add. */
const KEPT = /^(shared\/changes|backend)\//;

export async function restoreVersion(d: GateDeps, preview: Preview, version: string, data: 'keep' | 'that-day'): Promise<PublicationRecord> {
  const old = publications(d.state).findLast((p) => p.state === 'recorded' && p.app_version === version);
  if (!old) throw new HarnessError('not_found', `There is no version ${version}.`);
  const holder = d.state.tasks().find((t) => t.holds_lease);
  if (holder) throw new HarnessError('busy', `"${holder.title}" is still working and would undo this. Stop it first, then go back.`);
  if (data === 'that-day' && !(await exists(preview.dataDir(version)))) {
    throw new HarnessError('no_data', `The data of ${version} was not kept. Go back and keep what you added instead.`);
  }
  const live = await verifyLive(d);
  if (!live.ok) throw new HarnessError('live_changed', live.why);

  const { staging } = d.paths;
  const aside = join(d.paths.trial, 'gate-restore', 'app');
  await d.workspace.resetStaging(live.commit);
  const all = await d.workspace.changedPaths(staging, live.commit, old.commit);
  const files = all.filter((f) => !KEPT.test(f.path) && !templateOwned(f.path)); // the template's files go with the builder, not the version
  await d.workspace.resetStaging(old.commit);
  await rm(aside, { recursive: true, force: true });
  for (const f of files) if (f.action === 'write') await cp(join(staging, f.path), join(aside, f.path), { recursive: true });
  await d.workspace.resetStaging(live.commit);
  await d.workspace.applyFiles(aside, staging, files.map((f) => ({ ...f, sha256: null })));
  const next = nextVersion(d.state.build().app_version);
  await markUndone(staging, old, d, next ?? version);
  const why = `restore ${version} (${data})`;
  const commit = await d.workspace.commitAll(staging, `Go back to ${version}`, { Restores: version, Data: data });

  const model = await d.models.load(staging);
  const built = await buildAndStart(d, staging, model, 'gate', startScreens(model, []), 'as-it-was');
  if (built.kind === 'did-not-run') throw new HarnessError('not_run', `Going back was not tried: ${built.why}`);
  if (built.kind === 'ok') await built.built.running.stop();
  if (built.problems.length || built.kind === 'fail') throw new HarnessError('restore_failed', `${version} does not start any more, so nothing was changed: ${built.problems[0]?.message ?? ''}`);
  const done = await publishStaged(d, preview, { tasks: [], base: live.commit, commit, model, revision: null, note: null }, built.built.app, why);
  if (!done.ok) throw new HarnessError('restore_failed', `Going back failed at the last check, so the newer version stays: ${done.problems[0]?.message ?? ''}`);
  return publications(d.state).at(-1)!;
}

/** Later wishes stop outranking the book, but stay in the log. */
async function markUndone(staging: string, old: PublicationRecord, d: GateDeps, by: string): Promise<void> {
  const list = publications(d.state);
  const later = new Set(list.slice(list.findIndex((p) => p.id === old.id) + 1).flatMap((p) => (p.revision === null ? [] : [`${p.revision}.json`])));
  const dir = join(staging, 'shared/changes');
  for (const name of await readdir(dir).catch(() => [])) {
    if (later.has(name)) await writeAtomic(join(dir, name), canonicalJson({ ...(await readJson<object>(join(dir, name))), undone_by: by }));
  }
}
