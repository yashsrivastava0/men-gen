/**
 * `resume --move-over`: the newer template's own files go into the published app as one version, through the same
 * checks and publication as any change (design 4.14). The app's code, its data and what code writes stay.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RecordedFile } from '../contracts/index.ts';
import { exists, listFiles } from '../core/index.ts';
import type { Baseline } from './baseline.ts';
import type { Preview } from './preview.ts';
import { publishStaged } from './publication.ts';
import { buildAndStart } from './steps/build-batch.ts';
import { publications, verifyLive } from './steps/verify-live.ts';
import { problemKey, type GateDeps } from './types.ts';

const WHY = 'move over';
/** Written by the generators from the app model: never taken from the template. */
const MADE = new Set(['global.css', 'frontend/theme/values.ts']);
/** Folders that are the template's whole: what left the template leaves the app. */
const WHOLE = /^(runtime|frontend\/base)\//;
/** No role writes these (roles `NEVER_WRITE`), and no generator. `tests/generated/` is not here: code writes it from the app model. */
const FIXED = /^((runtime|frontend\/base)\/|frontend\/theme\/index\.ts$|[^/]+$)/;

/** A file of the app that only the template decides. */
export const templateOwned = (path: string): boolean => FIXED.test(path) && !MADE.has(path);

/** `nothing`: the app already has every file of today's template and generators. */
export type Moved = { ok: boolean; say: string; nothing?: boolean };
const no = (say: string): Moved => ({ ok: false, say: say.replace(/[. ]*$/, '.') });
const done: Moved = { ok: true, say: '' };

/** What differs from today's template. `clash`: files a worker may write that the app and the template both changed. */
async function changes(d: GateDeps): Promise<{ files: RecordedFile[]; clash: string[] }> {
  const { template, staging, live } = d.paths;
  const moves = publications(d.state).filter((p) => p.state === 'recorded' && p.why === WHY).reverse();
  /** what the template last gave the app at `path`: an earlier move, else the empty app */
  const given = async (path: string): Promise<string | null> => {
    for (const m of moves) {
      if ((await d.workspace.changedPaths(live, m.previous_commit, m.commit)).some((f) => f.path === path)) return d.workspace.showFile(live, m.commit, path);
    }
    return d.workspace.showFile(live, 'skeleton', path);
  };
  const todays = await listFiles(template);
  const files: RecordedFile[] = [];
  const clash: string[] = [];
  for (const path of todays.filter((p) => !MADE.has(p))) {
    const today = await readFile(join(template, path));
    const mine = await readFile(join(staging, path)).catch(() => null);
    if (mine?.equals(today)) continue;
    if (!templateOwned(path)) {
      const before = await given(path);
      if (today.toString() === before) continue; // the template did not change it: the app's own change stays
      if ((mine?.toString() ?? null) !== before) {
        clash.push(path);
        continue;
      }
    }
    files.push({ path, action: 'write', sha256: null });
  }
  for (const path of await listFiles(staging)) if (WHOLE.test(path) && !todays.includes(path)) files.push({ path, action: 'delete', sha256: null });
  return { files, clash };
}

export async function moveTemplate(d: GateDeps, preview: Preview, baseline: Baseline): Promise<Moved> {
  const { template, staging } = d.paths;
  if (!(await exists(template))) return no('The template is not there.');
  const live = await verifyLive(d);
  if (!live.ok) return no(live.why);
  await d.workspace.resetStaging(live.commit);
  const { files, clash } = await changes(d);
  if (clash.length) return no(`The app changed ${clash.join(', ')}, and the newer template changed it too.`);
  if (files.length) await d.workspace.applyFiles(template, staging, files);
  const model = await d.models.load(staging);
  // what code writes into an app comes from the newer generators too: it is written against the newer template
  const lacking = await d.generators.addLibraries?.(staging, d.config.settings.libraries); // the template's own files know nothing of them
  if (lacking) return no(lacking);
  const generated = !(await d.generators.verify(model, staging)).same;
  if (generated) await d.generators.generate(model, staging);
  const commit = await d.workspace.commitAll(staging, 'The builder was updated: the newer template files', {});
  if (!(await d.workspace.changedPaths(staging, live.commit, commit)).length) return { ...done, nothing: true };

  const built = await buildAndStart(d, staging, model, 'gate', Object.keys(model.screens));
  if (built.kind === 'did-not-run') return no(`The newer files could not be tried: ${built.why}`);
  if (built.kind === 'ok') await built.built.running.stop();
  // what the published app fails already is not the template's doing
  const known = built.problems.length ? await baseline.problemKeys() : new Set<string>();
  await baseline.drop();
  const fresh = built.problems.filter((p) => !known.has(problemKey(p)));
  if (built.kind === 'fail' || fresh.length) return no(`With the newer files the app does not pass: ${(fresh[0] ?? built.problems[0])?.message ?? 'no reason given'}`);
  const published = await publishStaged(d, preview, { tasks: [], base: live.commit, commit, model, revision: null, note: null }, built.built.app, WHY);
  return published.ok ? done : no(`The newer version did not start, so the old one stays: ${published.problems[0]?.message ?? ''}`);
}
