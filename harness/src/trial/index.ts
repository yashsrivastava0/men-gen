/** Trials: build a copy of the app, serve it, open it, test it, look at it, touch it (design 7.8 to 7.16, 5.3). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { BrowserHouse } from './browser.ts';
import { createBuildWeb } from './build-web.ts';
import type { BuildOptions, BuildResult } from './build-web.ts';
import type { TrialDeps } from './common.ts';
import { createLook } from './look.ts';
import { createRunTests } from './run-tests.ts';
import type { RunTestsOptions } from './run-tests.ts';
import { createServe } from './serve.ts';
import type { ServeOptions } from './serve.ts';
import { createWithApp } from './session.ts';
import type { Trials } from './session.ts';
import { HarnessError, listFiles, seatsFor } from '../core/index.ts';
import { testsRoot } from './common.ts';
import { Slots } from './slots.ts';
import { createStartTest } from './start-test.ts';
import { createTap } from './tap.ts';
import type { Session } from './tap.ts';
import { TaskLogs } from './task-logs.ts';
import { summarise } from './report.ts';
import { Tried } from './tried.ts';
import { createTry } from './try.ts';
import type { BuiltApp, RunningApp, TestRun, TrialService } from './types.ts';
import { createRunUnits } from './units.ts';

export type StartTest = TrialService['startTest'];
export type { TrialDeps } from './common.ts';

/** More than the port asks for: a build mode, a choice of tests, and the unit tests of rules, calls and generated code. */
export interface TrialServiceMore extends TrialService {
  buildWeb(appDir: string, o?: BuildOptions): Promise<BuildResult>;
  runTests(running: RunningApp, o: RunTestsOptions & { tried?: boolean }): Promise<TestRun>;
  runUnits(o: { appDir: string; testsDir: string; folders?: string[]; signal?: AbortSignal }): Promise<TestRun>;
}

export function createTrials(deps: TrialDeps): TrialServiceMore {
  const { paths, config } = deps;
  const slots = new Slots(paths.trial, seatsFor(config.settings.trials.max, 2));
  const browsers = new BrowserHouse(deps.processes);
  const logs = new TaskLogs();
  const sessions = new Map<string, Session>();
  const running = new Set<RunningApp>();
  const buildWeb = createBuildWeb(deps, () => undefined);
  const start = createServe(deps);
  const twins = new WeakMap<RunningApp, () => Promise<RunningApp>>();
  const inUse = new Set<string>();
  /** In a box the lock of the store cannot see a server of another box, so two test servers in one folder are refused here. */
  const own = (folder: string): (() => void) => {
    if (inUse.has(folder)) throw new HarnessError('not_run', `Another test server of this build already works in ${folder}.`);
    inUse.add(folder);
    return () => void inUse.delete(folder);
  };
  const serve = async (app: BuiltApp, o: ServeOptions): Promise<RunningApp> => {
    const free = o.mode === 'test' ? own(o.dataDir) : () => undefined;
    const made = await start(app, o).catch((error: unknown) => { free(); throw error; });
    const spares: Promise<RunningApp>[] = [];
    const mine: RunningApp = { ...made, stop: async () => {
      running.delete(mine);
      await Promise.all(spares.map((s) => s.then((x) => x.stop(), () => undefined)));
      await browsers.leave(made.url);
      await made.stop().finally(free);
    } };
    // a test loads its own data into the server it talks to, so test runs side by side need a server each (S4)
    if (o.mode === 'test') {
      twins.set(mine, () => {
        const dataDir = `${o.dataDir}-side-${spares.length + 1}`;
        const next = rm(dataDir, { recursive: true, force: true }).then(() => start(app, { mode: 'test', dataDir, ...(o.store ? { store: o.store } : {}) }));
        spares.push(next);
        return next;
      });
    }
    running.add(mine);
    return mine;
  };
  const parts = { slots, browsers, logs, buildWeb, serve };
  const trials: Trials = { ...parts, withApp: createWithApp(parts, (task) => tapping.close(task), paths.root) };
  const tapping = createTap(trials, sessions, paths.root);
  const opens = createStartTest(browsers);
  const startTest: StartTest = async (app, model, screens) => {
    const began = deps.clock.ms();
    const problems = await opens(app, model, screens);
    deps.state.log({ kind: 'trial', result: problems.length ? 'fail' : 'pass', step: 'start test', screens, ms: Math.round(deps.clock.ms() - began) }); // S12
    return problems;
  };
  const tried = new Tried();
  const runAll = createRunTests(deps, browsers, (app) => twins.get(app));
  /** With `tried`, what `try` has just proved on the very same content is taken over; the written tests always run. */
  const runTests = async (app: RunningApp, o: RunTestsOptions & { tried?: boolean }): Promise<TestRun> => {
    const screen = o.screens?.length === 1 ? o.screens[0]! : null;
    const known = o.tried && o.typed && screen && !o.journeys && !o.only?.length ? await tried.find(o.appDir, o.testsDir, screen) : null;
    if (!known) return runAll(app, o);
    const written = (await listFiles(join(await testsRoot(o.testsDir), screen!))).some((f) => /\.(spec|test)\.tsx?$/.test(f));
    deps.state.log({ kind: 'trial', result: 'ok', step: 'taken over', screens: [screen], tests: known.length, why: '`try` passed the checks made by code on the same content' });
    const own = written ? await runAll(app, { ...o, typed: false }) : { results: [], console: [] };
    return summarise([...own.results, ...known], own.console);
  };
  return {
    buildWeb, serve, startTest, runTests,
    runUnits: createRunUnits(deps),
    try: createTry(trials, startTest, runAll, deps.isStub, tried),
    look: createLook(deps, trials),
    tap: tapping.tap,
    logs: async (task, o) => logs.text(task.id, o),
    closeTask: async (task) => {
      await tapping.close(task);
      logs.forget(task);
    },
    closeAll: async () => {
      for (const task of [...sessions.keys()]) await tapping.close(task);
      for (const app of [...running]) await app.stop();
      await browsers.close();
    },
    queueLength: () => slots.waiting,
  };
}
