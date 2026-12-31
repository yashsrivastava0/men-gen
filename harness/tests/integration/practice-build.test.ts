/**
 * The whole pipeline on "Box by Box" with the practice model, from the book to the first preview (PLAN.md section 7, proof 3).
 * It looks only at what is true of every build: who held what, what was published, what `live/` is, what the report admits.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { nextOpen, nextYes } from '../../src/cli/drive.ts';
import { buildOptions, composeHarness, type Harness } from '../../src/compose/index.ts';
import type { BuildSnapshot, PublicationRecord } from '../../src/contracts/index.ts';
import { newId } from '../../src/core/index.ts';
import { BOOKS, tempFolder } from './books.ts';

const git = async (dir: string, ...args: string[]) => (await promisify(execFile)('git', ['-C', dir, ...args])).stdout.trim();
const MOST_WAITS = 30; // each one is an approval or a question; more means that the build goes round in circles

describe('a practice build of Box by Box', () => {
  let temp: Awaited<ReturnType<typeof tempFolder>>;
  let harness: Harness;
  let end: BuildSnapshot;
  const overlaps: string[] = [];
  let mostAtOnce = 0;

  beforeAll(async () => {
    temp = await tempFolder('practice');
    const { app, name } = await buildOptions(temp.dir, BOOKS.boxByBox);
    harness = await composeHarness({ buildsDir: temp.dir, app, env: { PATH: process.env['PATH'] } });
    const { state, conductor } = harness;
    const answers = { country: 'DE', currency: 'EUR' };
    harness.config.settings.intake.allow_unverified_hash = true; // a stand-in book (design 2.4, B3)
    const { report, bookHash } = await harness.intake(BOOKS.boxByBox, { answers, allowUnverifiedHash: true });
    expect(report.blockers).toEqual([]);
    const now = new Date().toISOString();
    await state.saveBuild({ // as the command `build` does it
      id: newId('bld'), app, name, phase: '0', status: 'running', paused_because: null, book_dir: BOOKS.boxByBox, book_hash: bookHash,
      app_version: 'v0', shared_revision: 0, answers, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory',
      versions: { harness: '0.1.0', runtime: '0.1.0', template: '0.1.0', node: process.versions.node }, created: now, updated: now,
    });

    state.subscribe((event) => {
      if (event.type !== 'task.changed') return;
      const holders = state.tasks().filter((t) => t.holds_lease);
      mostAtOnce = Math.max(mostAtOnce, holders.length);
      holders.forEach((a, i) => holders.slice(i + 1).forEach((b) => {
        if (state.leases.overlaps(a.lease, b.lease)) overlaps.push(`${a.title} and ${b.title}`);
      }));
    });

    for (let waits = 0; waits < MOST_WAITS; waits += 1) {
      await conductor.start();
      end = conductor.snapshot();
      if (end.build.phase === 'preview1' || end.build.status !== 'needs_user') break;
      const first = nextYes(end);
      if (!first) break;
      // as `--answers yes` does: every open question before work goes on, so that what follows runs side by side
      for (let yes: typeof first | null = first; yes; yes = yes.do === 'answer' ? nextOpen(conductor.snapshot()) : null) {
        expect((await conductor.act(yes)).ok, JSON.stringify(yes)).toBe(true);
      }
    }
  }, 7_200_000); // measured on 4 Linux cores: the shared parts take 17 minutes and each later phase about 20; it is slow, not stuck

  afterAll(async () => {
    await harness?.close();
    await temp?.remove();
  });

  it('is in practice mode: no paid call can happen', () => {
    expect(harness.config.live).toBe(false);
  });

  it('comes to the first preview and waits there for a person', async () => {
    const stuck = end.tasks.filter((t) => !['done', 'placeholder', 'cancelled'].includes(t.status)).map((t) => `${t.title}: ${t.status}, ${t.step}`);
    expect({ phase: end.build.phase, status: end.build.status, stuck }).toMatchObject({ phase: 'preview1', status: 'needs_user' });
    expect(end.preview.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+/);
    expect((await fetch(`${end.preview.url!.replace(/\/$/, '')}/_health`)).status).toBe(200);
  });

  it('never let two workers hold the same folder, and did work side by side', () => {
    expect(overlaps).toEqual([]);
    expect(mostAtOnce).toBeGreaterThan(1);
  });

  it('finished every publication: recorded or rolled back, never half way', () => {
    const last = lastStates(harness.state.publications());
    expect(last.length).toBeGreaterThan(0);
    expect(last.filter((p) => p.state !== 'recorded' && p.state !== 'rolled_back')).toEqual([]);
  });

  it('every finished task that has a commit is in a recorded publication', () => {
    const published = new Set(lastStates(harness.state.publications()).filter((p) => p.state === 'recorded').flatMap((p) => p.tasks));
    const missing = harness.state.tasks().filter((t) => t.status === 'done' && t.outcome?.commit && !published.has(t.id)).map((t) => t.title);
    expect(missing).toEqual([]);
  });

  it('live is exactly the last recorded commit, with nothing else in it', async () => {
    const recorded = lastStates(harness.state.publications()).filter((p) => p.state === 'recorded').at(-1);
    expect(await git(harness.paths.live, 'rev-parse', 'HEAD')).toBe(recorded?.commit);
    expect(await git(harness.paths.live, 'status', '--porcelain')).toBe('');
  });

  it('has a screen for each tile, and says which ones are placeholders', () => {
    expect(end.tiles).toHaveLength(20);
    const placeholders = end.tiles.filter((t) => t.state === 'placeholder').map((t) => t.screen).sort();
    expect([...end.honest.placeholders].sort()).toEqual(placeholders);
    expect(end.tiles.filter((t) => t.state !== 'done' && t.state !== 'placeholder')).toEqual([]);
  });

  it('the honest report admits what did not run', () => {
    const newest = new Map(harness.state.verifications().map((v) => [`${v.item}|${v.check}`, v]));
    const notRun = [...newest.values()].filter((v) => v.verdict === 'did-not-run');
    expect(end.honest).toMatchObject({ never_on_a_phone: true, stand_in: true });
    expect(end.honest.not_run).toBeGreaterThanOrEqual(notRun.length);
    expect(end.honest.not_run).toBeGreaterThan(0); // practice mode has no reviewer who looks, and no phone
  });
});

/** The newest line of each publication, in the order they began. */
function lastStates(rows: PublicationRecord[]): PublicationRecord[] {
  return [...new Map(rows.map((p) => [p.id, p])).values()];
}
