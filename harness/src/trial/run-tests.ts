/** Runs Playwright spec files against one running app, one test at a time, and turns the report into a TestRun (design 7.9, 7.16). */
import { realpath } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { HARNESS_ROOT, copyFromBox, exists, freshBoxFolder, listFiles, newId, readBoxFile, removeBoxPath, seatsFor, writeBoxFile } from '../core/index.ts';
import type { BrowserHouse } from './browser.ts';
import { appOfTests, clean, short, testsRoot } from './common.ts';
import { motionFiles } from './motion.ts';
import type { TrialDeps } from './common.ts';
import { readReport, summarise, broken } from './report.ts';
import type { AppModel, RunningApp, TestRun } from './types.ts';

export interface RunTestsOptions { appDir: string; testsDir: string; screens?: string[]; journeys?: string[]; typed: boolean; model: AppModel; signal?: AbortSignal; only?: string[]; reruns?: number;
  /** for a try that is meant to fail, on an app with nothing there: a missing button or change is waited for briefly */
  quick?: boolean }

const LIMIT_MS = 1_500_000;
const SPEC = /\.(spec|test)\.tsx?$/;

/** A second server of the same build with its own data, for an app the trials started; undefined for any other. */
export type Twins = (running: RunningApp) => (() => Promise<RunningApp>) | undefined;
interface Lane { server: Promise<RunningApp | null>; last: Promise<unknown>; load: number }
type OneRunOptions = RunTestsOptions & { everyJourney?: boolean };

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
  const side = (running: RunningApp): number => (noTwin.has(running) || !twins(running) ? 1 : Math.max(1, seatsFor(config.settings.trials.max, 2)));

  /** A free server of this app; a new one while fewer than `trials.max` stand; else the one with the least to do. */
  function laneFor(running: RunningApp): Lane {
    let list = lanes.get(running);
    if (!list) lanes.set(running, (list = [{ server: Promise.resolve(running), last: Promise.resolve(), load: 0 }]));
    const idle = list.find((l) => !l.load);
    if (idle) return idle;
    if (list.length >= side(running)) return list.reduce((a, b) => (b.load < a.load ? b : a));
    const lane: Lane = { server: twins(running)!().catch(() => null), last: Promise.resolve(), load: 0 };
    list.push(lane);
    return lane;
  }

  function inTurn(running: RunningApp, o: OneRunOptions): Promise<TestRun> {
    const asked = deps.clock.ms();
    const lane = laneFor(running);
    lane.load += 1; // booked before anything is awaited, so that the next caller sees it
    const mine = lane.last.catch(() => undefined).then(async () => {
      const server = await lane.server;
      if (!server) return null;
      const began = deps.clock.ms();
      const run = await oneRun(server, o);
      deps.state.log({ // S12
        kind: 'trial', result: run.verdict, step: 'tests', ...(o.screens ? { screens: o.screens } : {}), ...(o.journeys ? { journeys: o.journeys } : {}),
        tests: run.results.length, waited_ms: Math.round(began - asked), ms: Math.round(deps.clock.ms() - began),
      });
      return run;
    }).finally(() => { lane.load -= 1; });
    lane.last = mine;
    return mine.then((run) => {
      if (run) return run;
      noTwin.add(running); // the second server did not start: this app is tested one run at a time
      const list = lanes.get(running)!;
      const at = list.indexOf(lane);
      if (at >= 0) list.splice(at, 1); // a second run that waited for it finds it gone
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

  async function oneRun(running: RunningApp, o: OneRunOptions): Promise<TestRun> {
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
    const before = running.errors().length;
    // one journey of each group runs with motion on; its video is kept when the app under test is the live one (design 7.10)
    const moving = await motionFiles(files.filter((f) => f.screen === null).map((f) => f.path), join(root, 'journeys'), o.model);
    const videos = moving.size && o.appDir === deps.paths.live && (await browsers.canRecord()) ? join(dir, 'video') : null;
    let lent: Awaited<ReturnType<BrowserHouse['lend']>> | null = null;
    try {
      const report = join(dir, 'report.json');
      const configFile = join(dir, 'playwright.config.mjs');
      lent = await browsers.lend(running.url);
      const { endpoint } = lent;
      await writeBoxFile(o.appDir, `${folder}/playwright.config.mjs`, configText({
        files: files.map((f) => f.path), moving, report, out: join(dir, 'results'), only: o.only ?? [],
        retries: o.reruns ?? config.settings.tests.reruns, quick: o.quick ?? false, endpoint, url: running.url,
      }));
      const result = await processes.run([process.execPath, cli, 'test', '--config', configFile], {
        cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', reads: [home, appOfTests(root)], writable: [dir], reach: [Number(new URL(endpoint).port), Number(new URL(running.url).port)],
        env: { MDE_URL: running.url, MDE_TESTS_DIR: root, TMPDIR: join(dir, 'tmp'), PWTEST_CACHE_DIR: join(dir, 'tmp', 'cache'), FORCE_COLOR: '0', ...(videos ? { MDE_VIDEO_DIR: videos } : {}) },
        ...(o.signal ? { signal: o.signal } : {}),
      });
      o.signal?.throwIfAborted();
      if (videos) await keepRecordings(o.appDir, `${folder}/video`);
      const text = await readBoxFile(o.appDir, `${folder}/report.json`).catch(() => null);
      if (text === null) {
        const why = result.timedOut ? `the tests took longer than ${LIMIT_MS / 60_000} minutes` : `the test runner ended with code ${result.code}: ${short(clean(result.stderr || result.stdout, o.appDir, root).trim(), 600)}`;
        return summarise([...missing, broken('tests', null, why)], []);
      }
      const read = readReport(JSON.parse(text), files, [o.appDir, home]);
      const none = read.results.length ? [] : [broken('tests', null, o.only?.length ? `no test carries ${o.only.join(', ')}` : 'the runner found no test')];
      const silent = o.only?.length ? [] : screens.filter((s) => !empty.includes(s) && !read.results.some((r) => r.screen === s)).map((s) => broken(s, s, 'its spec files hold no test that ran'));
      return summarise([...missing, ...read.results, ...none, ...(read.results.length ? silent : [])], [...read.console, ...running.errors().slice(before)]);
    } finally {
      await lent?.stop();
      await removeBoxPath(o.appDir, folder);
      await removeBoxPath(home, typed);
    }
  }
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

/** What a screen draws is there at once, so on an empty one this is long enough for anything that will ever show. */
const QUICK_WAIT_MS = 2_500;

function configText(o: { files: string[]; moving: Set<string>; report: string; out: string; only: string[]; retries: number; quick: boolean; endpoint: string; url: string }): string {
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const grep = o.only.length ? `grep: new RegExp(${JSON.stringify(o.only.map((id) => `(?:^|[^\\w.-])${escape(id)}(?![\\w])`).join('|'))}),` : '';
  // one project for each folder, so the runner never walks a folder nobody asked for; journeys with motion on stand apart
  const kind = (f: string) => JSON.stringify([dirname(f), o.moving.has(f)]);
  const projects = [...new Set(o.files.map(kind))].map((key, i) => {
    const [dir, moving] = JSON.parse(key) as [string, boolean];
    const match = o.files.filter((f) => kind(f) === key).map((f) => `new RegExp(${JSON.stringify(`${escape(f)}$`)})`);
    return `{ name: 'part-${i + 1}', testDir: ${JSON.stringify(dir)}, testMatch: [${match.join(', ')}]${moving ? ', metadata: { motion: true }' : ''} }`;
  });
  return `// Written by the harness for one run.
export default {
  projects: [${projects.join(', ')}], ${grep}
  outputDir: ${JSON.stringify(o.out)}, reporter: [['json', { outputFile: ${JSON.stringify(o.report)} }]],
  workers: 1, fullyParallel: false, retries: ${o.retries}, timeout: 45000, globalTimeout: ${LIMIT_MS - 60_000}, expect: { timeout: ${o.quick ? QUICK_WAIT_MS : 5000} },
  use: { actionTimeout: ${o.quick ? QUICK_WAIT_MS : 10_000}, baseURL: ${JSON.stringify(o.url)}, connectOptions: { wsEndpoint: ${JSON.stringify(o.endpoint)} }, trace: 'off', video: 'off', screenshot: 'off' },
};
`;
}

