/**
 * The whole way with the practice model: the book, every screen, the first preview (PLAN.md section 7, proof 3), then the
 * changes a person asks for, going back, "Build backend", the database, finished. It looks only at what is true of every
 * build: who held what, what was published, what `live/` is, what the report admits.
 *
 * PRACTICE_BOOK=gym takes the small book. A build takes a long time, so PRACTICE_SAVE=<dir> keeps a copy of it at the
 * first preview, and PRACTICE_FROM=<dir> starts from such a copy instead of building again. PRACTICE_PORT=<n> lets a
 * second walk run beside the first.
 */
import { execFile } from 'node:child_process';
import { readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../src/app-model/index.ts';
import { ADDITION_WISH, dropStaged, stageAddition } from '../../src/changes/addition/index.ts';
import { nextOpen, nextYes } from '../../src/cli/drive.ts';
import { buildOptions, composeHarness, type Harness } from '../../src/compose/index.ts';
import { NO_TEST } from '../../src/conductor/effects/verify.ts';
import type { AppModel, BuildSnapshot, PublicationRecord, UserAction } from '../../src/contracts/index.ts';
import { HARNESS_ROOT, newId } from '../../src/core/index.ts';
import { BOOKS, tempFolder } from './books.ts';
import { boxAddition } from './box-addition.ts';

const git = async (dir: string, ...args: string[]) => (await promisify(execFile)('git', ['-C', dir, ...args])).stdout.trim();
const MOST_WAITS = 30; // each one is an approval or a question; more means that the build goes round in circles
const HOUR = 3_600_000;

interface Way {
  book: string; tiles: number;
  words: [old: string, next: string]; // a text on a screen, and what it becomes
  field: { wish: string; thing: string; name: string };
  remove: { wish: string; screen: string; button: string };
  add: { folder: (into: string) => Promise<string>; screen: string };
  hours: number; // the most one step may take; measured on 4 Linux cores: slow, not stuck
}
const WAYS: Record<string, Way> = {
  box: {
    book: BOOKS.boxByBox, tiles: 20, words: ['Start our move', 'Begin our move'],
    field: { wish: 'add a "Shelf" field to the box', thing: 'Box', name: 'shelf' },
    remove: { wish: 'remove the "Copy our address" button', screen: 'SCR-018', button: 'Copy our address' },
    add: { folder: (into) => boxAddition(BOOKS.boxByBox, into), screen: 'SCR-021' }, hours: 4,
  },
  gym: {
    book: BOOKS.gym, tiles: 8, words: ['Classes this week', 'Classes for this week'],
    field: { wish: 'add a "Coach note" field to the gym class', thing: 'GymClass', name: 'coach_note' },
    remove: { wish: 'remove the "Sign out" button', screen: 'SCR-007', button: 'Sign out' },
    add: { folder: async () => join(HARNESS_ROOT, 'tests/fixtures/gym-add-booking-rules'), screen: 'SCR-009' }, hours: 2,
  },
};
const which = process.env['PRACTICE_BOOK'] === 'gym' ? 'gym' : 'box';
const way = WAYS[which]!;
const HOURS = way.hours * HOUR;
const from = process.env['PRACTICE_FROM'] ? resolve(process.env['PRACTICE_FROM']) : null;
const save = process.env['PRACTICE_SAVE'] ? resolve(process.env['PRACTICE_SAVE']) : null;

describe(`the whole way in practice: ${which}`, () => {
  let temp: Awaited<ReturnType<typeof tempFolder>>;
  let harness: Harness;
  let end: BuildSnapshot;
  const overlaps: string[] = [];
  let mostAtOnce = 0;

  beforeAll(async () => {
    temp = await tempFolder('practice');
    let app: string;
    let name = '';
    if (from) {
      await promisify(execFile)('cp', ['-a', `${from}/.`, temp.dir]);
      app = (await readdir(temp.dir, { withFileTypes: true })).find((e) => e.isDirectory() && !e.name.startsWith('.'))!.name;
    } else ({ app, name } = await buildOptions(temp.dir, way.book));
    harness = await composeHarness({ buildsDir: temp.dir, app, env: { PATH: process.env['PATH'] } });
    const { state, conductor } = harness;
    harness.config.settings.intake.allow_unverified_hash = true; // a stand-in book (design 2.4, B3)
    const port = process.env['PRACTICE_PORT']; // two walks at once need a preview port each
    if (port) harness.config.settings.preview.port = Number(port);
    if (!from) {
      const answers = { country: 'DE', currency: 'EUR' };
      const { report, bookHash } = await harness.intake(way.book, { answers, allowUnverifiedHash: true });
      expect(report.blockers).toEqual([]);
      const now = new Date().toISOString();
      await state.saveBuild({ // as the command `build` does it
        id: newId('bld'), app, name, phase: '0', status: 'running', paused_because: null, book_dir: way.book, book_hash: bookHash,
        app_version: 'v0', shared_revision: 0, answers, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory',
        versions: { harness: '0.1.0', runtime: '0.1.0', template: '0.1.0', node: process.versions.node }, created: now, updated: now,
      });
    }

    state.subscribe((event) => {
      if (event.type !== 'task.changed') return;
      const holders = state.tasks().filter((t) => t.holds_lease);
      mostAtOnce = Math.max(mostAtOnce, holders.length);
      holders.forEach((a, i) => holders.slice(i + 1).forEach((b) => {
        if (state.leases.overlaps(a.lease, b.lease)) overlaps.push(`${a.title} and ${b.title}`);
      }));
    });

    end = await toRest('preview1');
    if (save && end.build.phase === 'preview1') {
      await state.flush();
      await rm(save, { recursive: true, force: true });
      await promisify(execFile)('cp', ['-a', `${temp.dir}/.`, save]);
    }
  }, HOURS);

  /** The preview cards and a change on hold are answered by the test itself: a yes here would skip what comes next. */
  const theTestsOwn = (a: UserAction): boolean => a.do === 'build-backend' || (a.do === 'answer' && /^(preview1|preview2|held)(:|$)/.test(a.question));

  /** Runs until nothing is left to do or a person has to look, saying yes to every question on the way. */
  async function toRest(stopAt: string | null = null): Promise<BuildSnapshot> {
    const { conductor } = harness;
    let now = conductor.snapshot();
    for (let waits = 0; waits < MOST_WAITS; waits += 1) {
      await conductor.start();
      now = conductor.snapshot();
      if (now.build.phase === stopAt || now.build.status !== 'needs_user') break;
      const first = nextYes(now);
      if (!first || theTestsOwn(first)) break;
      // as `--answers yes` does: every open question before work goes on, so that what follows runs side by side
      for (let yes: UserAction | null = first; yes && !theTestsOwn(yes); yes = yes.do === 'answer' ? nextOpen(conductor.snapshot()) : null) {
        expect((await conductor.act(yes)).ok, JSON.stringify(yes)).toBe(true);
      }
    }
    return now;
  }

  const press = async (action: UserAction): Promise<void> => {
    const said = await harness.conductor.act(action);
    expect(said.ok, `${JSON.stringify(action)}: ${said.say}`).toBe(true);
  };
  const liveModel = (): Promise<AppModel> => createAppModelStore().load(harness.paths.live);
  /** the words on the buttons of the screen that loses one */
  const buttons = async (): Promise<string[]> => {
    const model = await liveModel();
    const words = model.words[model.app.languages[0]!]!;
    return Object.values(model.screens[way.remove.screen]!.actions).map((a) => words[a.word]?.text ?? '');
  };
  const wordsOf = async (): Promise<string[]> => {
    const model = await liveModel();
    return Object.values(model.words[model.app.languages[0]!] ?? {}).map((w) => w.text);
  };
  /** A wish goes all the way to a new version of the app, or the test says why it did not. */
  async function change(wish: string): Promise<void> {
    await press({ do: 'wish', text: wish });
    const now = await toRest();
    const last = now.changes.at(-1)!;
    expect({ wish: last.wish, status: last.status, say: last.say }).toMatchObject({ status: 'done' });
    expect(last.after_version).toBeTruthy();
    expect((await fetch(`${now.preview.url!.replace(/\/$/, '')}/_health`)).status).toBe(200);
  }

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
    if (!from) expect(mostAtOnce).toBeGreaterThan(1);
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
    expect(end.tiles).toHaveLength(way.tiles);
    const placeholders = end.tiles.filter((t) => t.state === 'placeholder').map((t) => t.screen).sort();
    expect([...end.honest.placeholders].sort()).toEqual(placeholders);
    expect(end.tiles.filter((t) => t.state !== 'done' && t.state !== 'placeholder')).toEqual([]);
  });

  it('the honest report admits what did not run', () => {
    const newest = new Map(harness.state.verifications().map((v) => [`${v.item}|${v.check}`, v]));
    const notRun = [...newest.values()].filter((v) => v.verdict === 'did-not-run');
    expect(end.honest).toMatchObject({ never_on_a_phone: true, stand_in: true });
    expect(end.honest.not_run).toBeGreaterThanOrEqual(notRun.length);
    // and says what a stand-in assumed, and which test did not answer the same way twice
    expect(end.honest.gaps.some((g) => g.startsWith('Assumed: '))).toBe(true);
    for (const v of newest.values()) if (v.unsteady) expect(end.honest.gaps).toContain(`Unsteady test: ${v.item}`);
  });

  // ------------------------------------------------------------- the way on: each step needs the one before it

  let atPreview1 = '';

  it('takes a change of words', async () => {
    atPreview1 = harness.state.build().app_version;
    expect(await wordsOf()).toContain(way.words[0]);
    await change(`change "${way.words[0]}" to "${way.words[1]}"`);
    expect(await wordsOf()).toContain(way.words[1]);
  }, HOURS);

  it('takes a change of the look', async () => {
    const corner = (await liveModel()).look!.corner!;
    await change('make the corners rounder');
    expect((await liveModel()).look!.corner).toBeGreaterThan(corner);
  }, HOURS);

  it('takes a new field', async () => {
    await change(way.field.wish);
    expect((await liveModel()).things[way.field.thing]!.fields[way.field.name]).toBeDefined();
  }, HOURS);

  it('takes a removal', async () => {
    expect(await buttons()).toContain(way.remove.button);
    await change(way.remove.wish);
    expect(await buttons()).not.toContain(way.remove.button);
  }, HOURS);

  it('takes a new screen with `add`, and keeps what the person removed', async () => {
    await stageAddition(harness.paths, await way.add.folder(join(temp.dir, '.addition')));
    await change(ADDITION_WISH);
    await dropStaged(harness.paths);
    expect((await liveModel()).screens[way.add.screen]).toBeDefined();
    expect(await buttons()).not.toContain(way.remove.button);
  }, HOURS);

  it('goes back to the version of the first preview', async () => {
    await press({ do: 'restore', version: atPreview1, data: 'keep' });
    await toRest();
    const words = await wordsOf();
    expect(words).toContain(way.words[0]);
    expect(words).not.toContain(way.words[1]);
    expect((await liveModel()).screens[way.add.screen]).toBeUndefined();
  }, HOURS);

  it('builds the backend and comes to the second preview', async () => {
    await press({ do: 'build-backend' });
    const now = await toRest('preview2');
    const stuck = now.tasks.filter((t) => !['done', 'placeholder', 'cancelled'].includes(t.status)).map((t) => `${t.title}: ${t.status}, ${t.step}`);
    expect({ phase: now.build.phase, status: now.build.status, stuck }).toMatchObject({ phase: 'preview2', status: 'needs_user' });
    // the walk must not get through because nobody wrote a test for a journey
    const untested = harness.state.verifications().filter((v) => v.check === 'journey' && v.message?.endsWith(NO_TEST));
    expect(untested.map((v) => v.item)).toEqual([]);
    expect((await fetch(`${now.preview.url!.replace(/\/$/, '')}/_health`)).status).toBe(200);
  }, HOURS);

  it('is finished when the person says yes, on a database', async () => {
    await press({ do: 'approve', what: 'preview2' });
    const now = await toRest();
    expect({ status: now.build.status, store: now.build.store }).toMatchObject({ status: 'finished' });
    expect(now.build.store).not.toBe('memory');
  }, HOURS);
});

/** The newest line of each publication, in the order they began. */
function lastStates(rows: PublicationRecord[]): PublicationRecord[] {
  return [...new Map(rows.map((p) => [p.id, p])).values()];
}
