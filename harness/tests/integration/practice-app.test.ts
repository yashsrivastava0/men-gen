/**
 * Every practice answer of one book, put into its skeleton in the order a build asks for them, then checked and tried as
 * a build does it: minutes where a practice build takes hours. It shows whether the practice screens pass the checks and
 * tests of the gate. It says nothing about the conductor, the gate or the order in which work lands.
 * PRACTICE_BOOK=gym|box|bread runs one book only.
 */
import { execFile } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAppModelStore, pickExamples } from '../../src/app-model/index.ts';
import { createChecks } from '../../src/checks/index.ts';
import { practiceAnswers } from '../../src/compose/practice/index.ts';
import { loadConfig } from '../../src/config/index.ts';
import type { AppModel, BuildRecord, BuiltApp, CheckService, TaskRecord, TestRun } from '../../src/contracts/index.ts';
import { HARNESS_ROOT, systemClock } from '../../src/core/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { createTrials } from '../../src/trial/index.ts';
import { createProcesses } from '../../src/workspace/index.ts';
import { makeSkeleton } from '../../scripts/skeleton.ts';
import { BOOKS, tempFolder } from './books.ts';

const GYM = join(HARNESS_ROOT, '../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
const ALL = [['gym', 'the gym classes', GYM], ['box', 'Box by Box', BOOKS.boxByBox], ['bread', 'Morning Bread', BOOKS.second]] as const;
const WANTED = ALL.filter(([key]) => !process.env['PRACTICE_BOOK'] || process.env['PRACTICE_BOOK'] === key).map(([, name, book]) => [name, book] as const);

const task = (part: Partial<TaskRecord> & Pick<TaskRecord, 'role' | 'kind'>): TaskRecord => ({
  id: 'tsk_1', build: 'bld_1', phase: '4', title: 'a practice task', screen: null, screens: [], group: null, area: null, status: 'running', step: '', attempt: 1,
  priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null,
  conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null,
  change: null, brief: {}, outcome: null, created: '', updated: '', ...part,
});

/** The tasks of a build up to the first preview, in the order their answers may depend on each other (design 1.3). */
function tasksOf(model: AppModel): TaskRecord[] {
  const screens = Object.keys(model.screens).sort();
  const areas = [...new Set(Object.values(model.calls).map((c) => c.area))].sort();
  const examples = model.examples.length ? model.examples : pickExamples(model);
  return [
    task({ role: 'art-director', kind: 'art-direction' }), task({ role: 'rules', kind: 'rules' }),
    task({ role: 'data', kind: 'data' }), task({ role: 'kit', kind: 'kit' }),
    ...areas.flatMap((area) => [task({ role: 'test-writer', kind: 'tests', area: `calls/${area}` }), task({ role: 'calls', kind: 'calls', area })]),
    task({ role: 'test-writer', kind: 'tests', area: 'rules' }),
    ...examples.map((screen) => task({ role: 'test-writer', kind: 'tests', screen })),
    ...examples.map((screen) => task({ role: 'example', kind: 'example', screen })),
    ...screens.filter((s) => !examples.includes(s)).flatMap((screen) => [task({ role: 'test-writer', kind: 'tests', screen }), task({ role: 'screen', kind: 'screen', screen })]),
    ...Object.keys(model.journeys).sort().map((id) => task({ role: 'test-writer', kind: 'journey-tests', area: `journeys/${id}`, brief: { journey: id } })),
  ];
}

describe.each(WANTED)('the practice answers as a whole app: %s', (_name, book) => {
  let temp: Awaited<ReturnType<typeof tempFolder>>;
  let appDir: string;
  let model: AppModel;
  let checks: CheckService;
  const generators = createGenerators();
  let app: BuiltApp | null = null;
  const gaveUp: string[] = [];
  const logged: unknown[] = [];
  let closers: (() => Promise<unknown>)[] = [];

  beforeAll(async () => {
    temp = await tempFolder('practice-app');
    const made = await makeSkeleton(book, join(temp.dir, 'live'));
    appDir = made.appDir;
    model = made.model;
    const models = createAppModelStore();
    for (const t of tasksOf(model)) {
      const answer = practiceAnswers(model, t);
      if (answer.cannot) gaveUp.push(`${t.role} ${t.screen ?? t.area ?? ''}: ${answer.cannot.explanation}`);
      for (const file of answer.files) {
        await mkdir(dirname(join(appDir, file.path)), { recursive: true });
        await writeFile(join(appDir, file.path), file.content);
      }
      if (answer.modelOps.length) {
        const result = models.apply(model, answer.modelOps, { actor: 'art-director', by: 'art-director', add_only: false, user_change: false });
        if (!result.ok) throw new Error(`a model operation was refused: ${result.why}`);
        model = result.model;
      }
    }
    await models.save(appDir, model);
    await generators.generate(model, appDir);
    await generators.seed(model, appDir);

    const config = await loadConfig({ env: { PATH: process.env['PATH'] } });
    const processes = createProcesses(made.paths, { openWhereNoBox: true });
    const record = { id: 'bld_01JGH0000000000000000000AA', app: 'practice', name: 'practice', phase: '4', status: 'running', app_version: 'v0', store: 'memory' } as BuildRecord;
    const state = { emit: () => {}, log: (line: unknown) => void logged.push(line), build: () => record, saveFault: async (fault: unknown) => void logged.push(fault), requests: () => [] };
    checks = createChecks({ paths: { ...made.paths, live: appDir }, config, processes, clock: systemClock, state: state as never, generators });
    const trials = createTrials({
      paths: made.paths, config, processes, clock: systemClock, state: state as never,
      workspace: { linkLibraries: async () => {} }, checks,
    });
    closers = [() => trials.closeAll(), () => processes.killAll()];
    harness = { trials };
  }, 600_000);

  let harness: { trials: ReturnType<typeof createTrials> };

  afterAll(async () => {
    for (const close of closers) await close();
    if (!process.env['PRACTICE_KEEP']) await temp?.remove();
    else console.log(`kept: ${appDir}`);
  });

  it('no practice worker gives up: every screen can be written', () => {
    expect(gaveUp).toEqual([]);
  });

  it('the whole app passes its checks (types, lint, house and book rules, units)', async () => {
    const report = await checks.whole(appDir, model);
    expect(report.verdict === 'pass' ? '' : report.text).toBe('');
  }, 900_000);

  it('exports for the web', async () => {
    const built = await harness.trials.buildWeb(appDir);
    expect(built.ok ? [] : built.problems).toEqual([]);
    if (built.ok) app = built.app;
  }, 600_000);

  it('every screen and journey passes its typed and necessary tests', async () => {
    expect(app, 'the web export did not build').not.toBeNull();
    const running = await harness.trials.serve(app!, { mode: 'test', dataDir: join(temp.dir, 'data') });
    try {
      const run = await harness.trials.runTests(running, { appDir, testsDir: join(appDir, 'tests'), typed: true, model });
      expect(bad(run)).toEqual([]);
      console.log(`screen and journey tests: ${count(run)}`);
    } finally {
      await running.stop();
      await rm(join(temp.dir, 'data'), { recursive: true, force: true });
    }
  }, 4_500_000);

  // the gate's own question (design 7.7): would this test also pass where nothing works?
  it('every written screen test fails on a screen with every part drawn and nothing working, and on an empty one', async () => {
    const screens = Object.keys(model.screens).sort();
    const proves: string[] = []; // every test that did not fail: one that did not run is no proof either
    for (const kind of ['shell', 'placeholder'] as const) {
      const dir = join(temp.dir, kind);
      await promisify(execFile)('cp', ['-a', appDir, dir]);
      for (const screen of screens) {
        const source = kind === 'shell' ? generators.shell(model, screen) : generators.placeholder(model, screen, 'This screen is not built yet.');
        await writeFile(join(dir, 'frontend/screens', screen, 'Screen.tsx'), source);
      }
      const built = await harness.trials.buildWeb(dir);
      expect(built.ok ? [] : built.problems).toEqual([]);
      if (!built.ok) continue;
      const running = await harness.trials.serve(built.app, { mode: 'test', dataDir: join(temp.dir, `data-${kind}`) });
      try {
        const run = await harness.trials.runTests(running, { appDir: dir, testsDir: join(appDir, 'tests'), screens, journeys: Object.keys(model.journeys), typed: false, reruns: 0, model });
        proves.push(...run.results.filter((r) => r.verdict !== 'fail').map((r) => `${kind}: ${r.title}: ${r.verdict}`));
        proves.push(...screens.filter((s) => !run.results.some((r) => r.screen === s)).map((s) => `${kind}: ${s}: no result`));
      } finally {
        await running.stop();
        await rm(dir, { recursive: true, force: true });
        await rm(join(temp.dir, `data-${kind}`), { recursive: true, force: true });
      }
    }
    expect(proves).toEqual([]);
  }, 4_500_000);

  it('the rule and call tests pass', async () => {
    const run = await harness.trials.runUnits({ appDir, testsDir: join(appDir, 'tests') });
    expect(bad(run)).toEqual([]);
    console.log(`unit tests: ${count(run)}`);
  }, 900_000);
});

// a test that did not run blocks a task in a build as much as one that failed
const bad = (run: TestRun): string[] => run.results.filter((r) => r.verdict !== 'pass').map((r) => `${r.id} ${r.title}: ${r.verdict}: ${(r.message ?? '').slice(0, 300)}`);
const count = (run: TestRun): string => Object.entries(run.results.reduce<Record<string, number>>((n, r) => ({ ...n, [r.verdict]: (n[r.verdict] ?? 0) + 1 }), {})).map(([k, v]) => `${v} ${k}`).join(', ');
