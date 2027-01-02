/** Runs Playwright spec files against one running app, one test at a time, and turns the report into a TestRun (design 7.9, 7.16). */
import { readFile, realpath } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { HARNESS_ROOT, copyFromBox, exists, freshBoxFolder, listFiles, newId, readBoxFile, removeBoxPath, seatsFor, writeBoxFile } from '../core/index.ts';
import type { BrowserHouse } from './browser.ts';
import { appOfTests, clean, short, testsRoot } from './common.ts';
import { motionFiles } from './motion.ts';
import type { TrialDeps } from './common.ts';
import { GUARDED, broken, failures, joinReruns, readReport, summarise, type PwReport } from './report.ts';
import { WAITS, configText, limitFor, type RunConfig } from './test-config.ts';
import type { AppModel, RunningApp, TestRun } from './types.ts';

export interface RunTestsOptions { appDir: string; testsDir: string; screens?: string[]; journeys?: string[]; typed: boolean; model: AppModel; signal?: AbortSignal; only?: string[]; reruns?: number;
  /** for a try that is meant to fail, on an app with nothing there: a missing button or change is waited for briefly */
  quick?: boolean }

const SPEC = /\.(spec|test)\.tsx?$/;

/** A second server of the same build with its own data, for an app the trials started; undefined for any other. */
export type Twins = (running: RunningApp) => (() => Promise<RunningApp>) | undefined;
interface Lane { server: Promise<RunningApp | null>; last: Promise<unknown>; load: number }
type OneRunOptions = RunTestsOptions & { everyJourney?: boolean };

/**
 * A rerun tells an unsteady test from a broken one. When many fail the app is broken: trying each again only costs minutes.
 * Those that guard money and the like are always tried again, or an unsteady one could pass in both halves of a split batch.
 */
const FEW = 3;
const worthARerun = (failed: number, all: number): boolean => failed > 0 && (failed <= FEW || failed * 3 <= all);
/** From so many tests on a second server is worth its start. */
const LONG_RUN = 8;

export function createRunTests(deps: TrialDeps, browsers: BrowserHouse, twins: Twins = () => undefined) {
  const { processes, checks, config } = deps;

  /** shots/journeys/: for the user to watch. A newer run of the same journey takes the older one's place. */
  async function keepRecordings(appDir: string, from: string): Promise<void> {
    const to = join(deps.paths.shots, 'journeys');
    for (const name of await copyFromBox(appDir, from, to, /\.webm$/).catch(() => [])) {
      deps.state.emit('shot.taken', { path: `shots/journeys/${name}`, recording: true });
    }
  }

  // Every test loads its own data into the server it talks to, so two runs on one server would wipe each other's:
  // on one server they take turns, and runs side by side get a server each (S4).
  const lanes = new WeakMap<RunningApp, Lane[]>();
  const noTwin = new WeakSet<RunningApp>();
  let busy = 0; // servers in use by test runs now, over all apps
  const side = (running: RunningApp): number => (noTwin.has(running) || !twins(running) ? 1 : Math.max(1, seatsFor(config.settings.trials.max, 2)));

  /** A free server of this app; a new one while fewer than `trials.max` stand; else the one with the least to do. */
  function laneFor(running: RunningApp): Lane {
    let list = lanes.get(running);
    if (!list) lanes.set(running, (list = [{ server: Promise.resolve(running), last: Promise.resolve(), load: 0 }]));
    const idle = list.find((l) => !l.load);
    if (idle) return idle;
    if (list.length >= side(running)) return list.reduce((a, b) => (b.load < a.load ? b : a));
    return newLane(running, list);
  }
  function newLane(running: RunningApp, list: Lane[]): Lane {
    const lane: Lane = { server: twins(running)!().catch(() => null), last: Promise.resolve(), load: 0 };
    list.push(lane);
    return lane;
  }

  /** A second server for one long run, when no other run of any app wants the seat. Who comes later waits behind this run. */
  async function helper(running: RunningApp, until: Promise<unknown>): Promise<RunningApp | null> {
    if (noTwin.has(running) || busy >= side(running)) return null;
    const list = lanes.get(running)!;
    const lane = list.find((l) => !l.load) ?? (list.length < side(running) ? newLane(running, list) : null);
    if (!lane) return null;
    busy += 1;
    lane.load += 1;
    lane.last = until.catch(() => undefined);
    void lane.last.then(() => { lane.load -= 1; busy -= 1; });
    const server = await lane.server;
    if (!server) leave(running, lane);
    return server;
  }
  /** The second server did not start: this app is tested one run at a time. */
  function leave(running: RunningApp, lane: Lane): void {
    noTwin.add(running);
    const list = lanes.get(running)!;
    const at = list.indexOf(lane);
    if (at >= 0) list.splice(at, 1); // a second run that waited for it finds it gone
  }

  function inTurn(running: RunningApp, o: OneRunOptions): Promise<TestRun> {
    const asked = deps.clock.ms();
    const lane = laneFor(running);
    lane.load += 1; // booked before anything is awaited, so that the next caller sees it
    const mine: Promise<TestRun | null> = lane.last.catch(() => undefined).then(async () => {
      const server = await lane.server;
      if (!server) return null;
      const began = deps.clock.ms();
      busy += 1;
      const run = await oneRun(server, o, () => helper(running, mine)).finally(() => { busy -= 1; });
      deps.state.log({ // S12
        kind: 'trial', result: run.verdict, step: 'tests', ...(o.screens ? { screens: o.screens } : {}), ...(o.journeys ? { journeys: o.journeys } : {}),
        tests: run.results.length, waited_ms: Math.round(began - asked), ms: Math.round(deps.clock.ms() - began),
      });
      return run;
    }).finally(() => { lane.load -= 1; });
    lane.last = mine;
    return mine.then((run) => {
      if (run) return run;
      leave(running, lane);
      return inTurn(running, o);
    });
  }

  /** The screens of a long run in parts, and the journeys on their own; one part where a server cannot be doubled. */
  async function parts(running: RunningApp, o: RunTestsOptions): Promise<OneRunOptions[]> {
    const every = !o.screens && !o.journeys;
    const screens = o.screens ?? (every ? Object.keys(o.model.screens).filter((s) => !o.model.removed.includes(s)) : []);
    const n = Math.min(side(running), screens.length);
    if (n < 2 || o.only?.length) return [o]; // `only` names tests: a part without them would look as if it had not run
    const { journeys, ...rest } = o;
    const out: OneRunOptions[] = Array.from({ length: n }, (_, i) => ({ ...rest, screens: screens.filter((_, k) => k % n === i) }));
    if (journeys?.length) out.push({ ...rest, screens: [], journeys });
    else if (every && (await listFiles(join(await testsRoot(o.testsDir), 'journeys'))).some((f) => SPEC.test(f))) out.push({ ...rest, screens: [], everyJourney: true });
    return out;
  }

  return async function runTests(running: RunningApp, o: RunTestsOptions): Promise<TestRun> {
    const asked = await parts(running, o);
    if (asked.length === 1) return inTurn(running, asked[0]!);
    const runs = await Promise.allSettled(asked.map((part) => inTurn(running, part)));
    const broke = runs.find((r) => r.status === 'rejected');
    if (broke) throw broke.reason;
    const done = runs.map((r) => (r as PromiseFulfilledResult<TestRun>).value);
    return summarise(done.flatMap((r) => r.results), done.flatMap((r) => r.console));
  };

  async function oneRun(running: RunningApp, o: OneRunOptions, more: () => Promise<RunningApp | null>): Promise<TestRun> {
    o.signal?.throwIfAborted();
    const root = await testsRoot(o.testsDir);
    const all = !o.screens && !o.journeys;
    const screens = o.screens ?? (all ? Object.keys(o.model.screens).filter((s) => !o.model.removed.includes(s)) : []);
    // typed specs lie beside the tests' own app, because the test kit finds starting states from the place of the spec file
    const home = basename(root) === 'tests' && (await exists(join(dirname(root), 'runtime'))) ? dirname(root) : o.appDir;
    const run = newId('pub').slice(4);
    const typed = `.out/typed-${run}`;
    const typedDir = join(home, typed);
    if (!(await exists(join(home, 'node_modules')))) await deps.workspace.linkLibraries(home);
    const files: { path: string; screen: string | null }[] = [];
    const empty: string[] = [];
    for (const screen of screens) {
      const own = (await listFiles(join(root, screen))).filter((f) => SPEC.test(f)).map((f) => ({ path: join(root, screen, f), screen }));
      if (o.typed) {
        const path = join(typedDir, `${screen}.spec.ts`);
        const text = checks.typedSpec(o.model, screen);
        if (text.trim()) {
          await writeBoxFile(home, `${typed}/${screen}.spec.ts`, text);
          own.push({ path, screen });
        }
      }
      if (!own.length) empty.push(screen);
      files.push(...own);
    }
    if (all || o.journeys || o.everyJourney) {
      const names = (o.journeys ?? []).map((j) => j.toLowerCase());
      const found = (await listFiles(join(root, 'journeys'))).filter((f) => SPEC.test(f) && (all || o.everyJourney || names.some((n) => f.toLowerCase().includes(n))));
      files.push(...found.map((f) => ({ path: join(root, 'journeys', f), screen: null })));
      if (o.journeys?.length && !found.length) empty.push(...o.journeys);
    }
    const missing = empty.map((id) => broken(id, screens.includes(id) ? id : null, 'no tests were found for it'));
    if (!files.length) return summarise(missing.length ? missing : [broken('tests', null, 'no tests were found')], []);

    const cli = await runnerOf(o.appDir);
    const folder = `.out/tests/${run}`;
    const dir = join(o.appDir, folder);
    await freshBoxFolder(o.appDir, `${folder}/tmp`);
    const count = await howMany(files.map((f) => f.path));
    const limitMs = limitFor(count);
    const second = !o.only?.length && count >= LONG_RUN ? await more() : null;
    const servers = second ? [running, second] : [running];
    const before = servers.map((s) => s.errors().length);
    // one journey of each group runs with motion on; its video is kept when the app under test is the live one (design 7.10)
    const moving = await motionFiles(files.filter((f) => f.screen === null).map((f) => f.path), join(root, 'journeys'), o.model);
    const videos = moving.size && o.appDir === deps.paths.live && (await browsers.canRecord()) ? join(dir, 'video') : null;
    let lent: Awaited<ReturnType<BrowserHouse['lend']>> | null = null;
    try {
      lent = await browsers.lend(servers.map((s) => s.url));
      const { endpoint } = lent;
      const reruns = o.reruns ?? config.settings.tests.reruns;
      const setup: RunConfig = { files: files.map((f) => f.path), moving, report: join(dir, 'report.json'), out: join(dir, 'results'), only: o.only ?? [], retries: 0, quick: o.quick ?? false, endpoint, urls: servers.map((s) => s.url), waits: o.quick ? null : join(dir, 'waits'), limitMs };
      await writeBoxFile(o.appDir, `${folder}/waits.mjs`, WAITS);
      const play = async (c: RunConfig, ...args: string[]): Promise<PwReport | string> => {
        const configFile = join(dir, 'playwright.config.mjs');
        await writeBoxFile(o.appDir, `${folder}/playwright.config.mjs`, configText(c));
        const result = await processes.run([process.execPath, cli, 'test', '--config', configFile, ...args], {
          cwd: o.appDir, timeoutMs: limitMs, sandbox: 'model-code', reads: [home, appOfTests(root)], writable: [dir], reach: [endpoint, ...c.urls].map((u) => Number(new URL(u).port)),
          env: { MDE_URL: running.url, MDE_TESTS_DIR: root, TMPDIR: join(dir, 'tmp'), PWTEST_CACHE_DIR: join(dir, 'tmp', 'cache'), FORCE_COLOR: '0', ...(videos ? { MDE_VIDEO_DIR: videos } : {}) },
          ...(o.signal ? { signal: o.signal } : {}),
        });
        o.signal?.throwIfAborted();
        const text = await readBoxFile(o.appDir, `${folder}/${basename(c.report)}`).catch(() => null);
        if (text !== null) return JSON.parse(text) as PwReport;
        return result.timedOut ? `the tests took longer than ${Math.round(limitMs / 60_000)} minutes` : `the test runner ended with code ${result.code}: ${short(clean(result.stderr || result.stdout, o.appDir, root).trim(), 600)}`;
      };
      const first = await play(setup);
      if (videos) await keepRecordings(o.appDir, `${folder}/video`);
      if (typeof first === 'string') return summarise([...missing, broken('tests', null, first)], []);
      const failed = failures(first);
      const few = worthARerun(failed.failed, failed.all); // these once more with the full wait; a second run without an answer changes nothing
      const again = reruns > 0 && (few || failed.guarded)
        ? await play({ ...setup, report: join(dir, 'again.json'), retries: reruns - 1, waits: few ? null : setup.waits }, '--last-failed', ...(few ? [] : ['--grep', GUARDED.source])) : null;
      const read = readReport(again && typeof again !== 'string' ? joinReruns(first, again) : first, files, [o.appDir, home]);
      const none = read.results.length ? [] : [broken('tests', null, o.only?.length ? `no test carries ${o.only.join(', ')}` : 'the runner found no test')];
      const silent = o.only?.length ? [] : screens.filter((s) => !empty.includes(s) && !read.results.some((r) => r.screen === s)).map((s) => broken(s, s, 'its spec files hold no test that ran'));
      return summarise([...missing, ...read.results, ...none, ...(read.results.length ? silent : [])], [...read.console, ...servers.flatMap((s, i) => s.errors().slice(before[i]))]);
    } finally {
      await lent?.stop();
      await removeBoxPath(o.appDir, folder);
      await removeBoxPath(home, typed);
    }
  }
}

/** About how many tests these files hold. */
async function howMany(files: string[]): Promise<number> {
  const texts = await Promise.all(files.map((f) => readFile(f, 'utf8').catch(() => '')));
  return texts.reduce((sum, text) => sum + (text.match(/^\s*test\(/gm)?.length ?? 0), 0);
}

/** The runner must be the same library that the spec files import, or Playwright refuses to run them. */
async function runnerOf(appDir: string): Promise<string> {
  for (const base of [appDir, HARNESS_ROOT]) {
    for (const name of ['@playwright/test', 'playwright']) {
      const path = join(base, 'node_modules', name, 'cli.js');
      if (await exists(path)) return realpath(path);
    }
  }
  return join(HARNESS_ROOT, 'node_modules', 'playwright', 'cli.js');
}
