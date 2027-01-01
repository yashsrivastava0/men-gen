/** committed -> activated -> verified -> recorded, or rolled back. Each state is on disk before the next step (design 4.14). */
import { join } from 'node:path';
import type { Problem, PublicationRecord, SharedNote, TaskRecord } from '../contracts/index.ts';
import { exists, messageOf, newId, readJson } from '../core/index.ts';
import { closeFaults } from './faults.ts';
import { isPlaceholder } from './kinds.ts';
import type { Preview } from './preview.ts';
import { logFiles } from './text.ts';
import type { GateDeps, Staged } from './types.ts';
import { problem } from './types.ts';
import type { BuiltApp } from '../contracts/index.ts';

export type Published = { ok: true } | { ok: false; problems: Problem[] };

export function nextVersion(now: string): string | null {
  return now === 'v0' ? null : `v${Number(now.slice(1)) + 1}`;
}

const line = (d: GateDeps, pub: PublicationRecord, change: Partial<PublicationRecord>): PublicationRecord =>
  ({ ...pub, ...change, at: d.clock.now().toISOString() });

/** Step 7: live moves once, then the rest. */
export async function publishStaged(d: GateDeps, preview: Preview, staged: Staged, app: BuiltApp, why?: string): Promise<Published> {
  await preview.prepare(staged.commit, { appDir: d.paths.staging, app });
  await d.probe?.('before-move');
  await d.workspace.moveLive(d.paths.staging, staged.commit);
  await d.probe?.('live-moved');
  const pub: PublicationRecord = {
    id: newId('pub'), state: 'committed', tasks: staged.tasks.map((t) => t.id), commit: staged.commit, previous_commit: staged.base,
    revision: staged.revision, app_version: nextVersion(d.state.build().app_version), at: d.clock.now().toISOString(), ...(why ? { why } : {}),
  };
  await d.state.addPublication(pub);
  await d.probe?.('committed');
  return finish(d, preview, pub);
}

/** Goes on from whatever state was reached; also the way back after a crash. */
export async function finish(d: GateDeps, preview: Preview, from: PublicationRecord): Promise<Published> {
  let pub = from;
  if (pub.state === 'committed' || pub.state === 'activated') {
    let problems: Problem[];
    try {
      await preview.activate(pub); // done again after a crash: a preview server does not outlive the harness
      if (pub.state === 'committed') {
        pub = line(d, pub, { state: 'activated' });
        await d.state.addPublication(pub);
        await d.probe?.('activated');
      }
      problems = await preview.verify(pub);
    } catch (error) {
      problems = [problem('preview', `error preview: ${messageOf(error)}`)];
    }
    if (problems.length) {
      await rollBack(d, preview, pub, problems[0]!.message);
      return { ok: false, problems };
    }
    pub = line(d, pub, { state: 'verified' });
    await d.state.addPublication(pub);
    await d.probe?.('verified');
  }
  await record(d, preview, pub);
  return { ok: true };
}

/** `rolled_back` is written before it is done, so a crash in between is finished by the next start. */
export async function rollBack(d: GateDeps, preview: Preview, pub: PublicationRecord, why: string): Promise<void> {
  const broken = pub.commit;
  if (pub.state !== 'rolled_back') {
    await d.state.addPublication(line(d, pub, { state: 'rolled_back', why: `${pub.why ? `${pub.why}: ` : ''}${why}`.slice(0, 500) }));
    await d.probe?.('rolled-back-written');
  }
  let head = await d.workspace.head(d.paths.live);
  if ((await d.workspace.changedPaths(d.paths.live, pub.previous_commit, head)).length) {
    head = await d.workspace.revertLiveTo(pub.previous_commit, `Go back: ${why.split('\n')[0]!.slice(0, 120)}`);
  }
  await d.probe?.('live-back');
  // the record must follow live even when the preview cannot be put back: a record behind it blocks every later publish
  let stuck = '';
  try { await preview.rollback(pub, head); } catch (error) {
    stuck = ` (the preview did not come back: ${messageOf(error)})`;
    d.state.log({ kind: 'error', result: 'fail', what: 'the preview did not come back after going back', why: messageOf(error) });
  }
  await d.state.addPublication(line(d, pub, { state: 'rolled_back', commit: head, why: `undid ${broken.slice(0, 12)}: ${why}${stuck}`.slice(0, 500) }));
  d.state.emit('rolled_back', { publication: pub.id, why: `${why}${stuck}`.slice(0, 300) });
}

/** Step 10. Every part may already be done, so it can be repeated after a crash. */
async function record(d: GateDeps, preview: Preview, pub: PublicationRecord): Promise<void> {
  const known = new Set(d.state.tasks().map((t) => t.id));
  const done: TaskRecord[] = [];
  for (const id of pub.tasks.filter((t) => known.has(t))) {
    const task = d.state.task(id);
    const kind = isPlaceholder(task) ? 'placeholder' : 'done';
    await closeFaults(d, task);
    Object.assign(task, {
      status: kind, step: kind, holds_lease: false, waiting_on: null,
      outcome: { kind, say: task.outcome?.say ?? task.outcome?.notes?.summary ?? `${task.title} is published.`, notes: task.outcome?.notes ?? null, commit: pub.commit },
    });
    await d.state.saveTask(task);
    await d.state.leases.release(id);
    await d.workspace.removeCopy(task);
    done.push(task);
  }
  if (pub.revision !== null && !d.state.revisions().some((r) => r.revision === pub.revision)) {
    const file = join(d.paths.live, 'shared/changes', `${pub.revision}.json`);
    if (await exists(file)) await d.state.addRevision({ ...(await readJson<SharedNote>(file)), commit: pub.commit });
  }
  await d.state.saveBuild({ ...(pub.revision !== null ? { shared_revision: pub.revision } : {}), ...(pub.app_version ? { app_version: pub.app_version } : {}) });
  if (pub.app_version) await d.workspace.tag(d.paths.live, pub.app_version, pub.commit);
  await d.state.addPublication(line(d, pub, { state: 'recorded' }));
  await preview.clean([pub.commit, pub.previous_commit]);
  d.state.emit('published', { publication: pub.id, tasks: pub.tasks, commit: pub.commit, version: pub.app_version });
  const screens = [...new Set(done.flatMap((t) => (t.screen ? [t.screen] : t.screens ?? [])))].sort();
  d.state.log({ kind: 'publish', result: 'pass', tasks: pub.tasks, commit: pub.commit, version: pub.app_version, ...(screens.length ? { screens } : {}), ...logFiles(done.flatMap((t) => t.files ?? [])) });
  await d.onRecorded?.(done, pub.revision);
}
