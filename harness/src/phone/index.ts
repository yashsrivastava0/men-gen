/**
 * The phone: which tools are here, a local development build, phone tests, and the address for a phone on the same Wi-Fi
 * (design 3.10, 7, 8.4). Nothing is uploaded, nothing goes to a store. What cannot run answers `did-not-run` with the reason.
 */
import { cp, rm, symlink } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import type { AppModel, BuildPaths, Clock, HarnessConfig, Processes, StateStore, Verdict } from '../contracts/index.ts';
import { messageOf, redact, writeAtomic } from '../core/index.ts';
import { phoneLink } from './address.ts';
import { flowsOf } from './flows.ts';
import { openRelay } from './relay.ts';
import { deviceFor, recordShots, takeShots } from './shots.ts';
import type { ScreenShot } from './shots.ts';
import type { PhoneTool, ToolState } from './tools.ts';
import { findTools } from './tools.ts';

export { flowOf, flowsOf } from './flows.ts';
export type { Flow } from './flows.ts';
export { lanAddress, phoneLink } from './address.ts';
export { openRelay } from './relay.ts';
export { deviceFor, recordShots, shotFlow, shotName, takeShots, SHOT_RECORD } from './shots.ts';
export type { ScreenShot } from './shots.ts';
export type { PhoneTool, ToolState } from './tools.ts';

export type Platform = 'ios' | 'android';
export interface PhoneResult { verdict: Verdict; say: string; log: string }
export interface FlowResult extends PhoneResult { flows: { journey: string; verdict: Verdict; say: string; gaps: string[] }[] }
export interface ShotsResult extends PhoneResult { screens: ScreenShot[] }
export interface PhoneDeps { paths: BuildPaths; config: HarnessConfig; clock: Clock; state: StateStore; processes: Processes; /** this computer's networks; tests give their own */ nets?: Parameters<typeof phoneLink>[2]; [more: string]: unknown }
export interface PhoneService {
  tools(): Promise<ToolState[]>;
  /**
   * A preview build on this computer, from the copy in `appDir` (never live itself: prebuild writes native folders).
   * `server` is the address of the app's server, built into the app.
   */
  build(appDir: string, platform: Platform, server?: string): Promise<PhoneResult>;
  runFlows(model: AppModel, platform: Platform, appId: string): Promise<FlowResult>;
  /** one picture of each screen from the running simulator or attached phone that has the app; without one, did-not-run */
  shots(model: AppModel, platform: Platform, appId: string): Promise<ShotsResult>;
  link(port: number, model: AppModel): ReturnType<typeof phoneLink>;
  /** the link for a phone to a running preview; the preview is reachable from the network until `stop` */
  open(previewUrl: string, model: AppModel, nets?: Parameters<typeof phoneLink>[2]): Promise<PhoneOpen>;
  /** the preview build of a copy of the published app, then the phone tests and pictures; `previewUrl` is where the app's server runs */
  test(model: AppModel, platform: Platform, previewUrl?: string): Promise<{ build: PhoneResult; flows: FlowResult; shots: ShotsResult }>;
}
export type PhoneOpen = { ok: true; url: string; app: string; say: string; stop(): Promise<void> } | { ok: false; say: string };

/** The same rule as template/app.config.ts. */
export function appIdOf(model: AppModel): string {
  const scheme = model.app.scheme.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'app';
  return `app.mobigen.${scheme.replace(/^[0-9]+/, '') || 'app'}`;
}

const NEEDS: Record<Platform, PhoneTool[]> = { ios: ['xcode', 'simulator'], android: ['android', 'java'] };
const NOT_COPIED = new Set(['.git', 'node_modules', '.out', '.expo']);

export function createPhone(deps: PhoneDeps): PhoneService {
  const { processes, paths, state } = deps;
  const tools = () => findTools(processes, paths.root);
  const missing = async (names: PhoneTool[]) => (await tools()).filter((t) => names.includes(t.tool) && !t.found).map((t) => t.say).join(' ');
  const report = <T extends PhoneResult>(what: string, r: T): T => {
    state.log({ kind: 'process', result: r.verdict === 'pass' ? 'pass' : r.verdict, what, say: r.say });
    return r;
  };

  async function build(appDir: string, platform: Platform, server?: string): Promise<PhoneResult> {
    const lacks = await missing(NEEDS[platform]);
    if (lacks) return report('phone build', { verdict: 'did-not-run', say: lacks, log: '' });
    if (appDir === paths.live) return report('phone build', { verdict: 'did-not-run', say: 'A phone build needs its own copy of the app, not the published one.', log: '' });
    const steps = [
      ['node_modules/.bin/expo', 'prebuild', '--platform', platform, '--no-install'],
      // a release build holds the app's code and settings; a debug build would fetch both from a bundler nobody runs
      platform === 'ios' ? ['node_modules/.bin/expo', 'run:ios', '--no-bundler', '--configuration', 'Release'] : ['node_modules/.bin/expo', 'run:android', '--no-bundler', '--variant', 'release'],
    ];
    const env = { EXPO_NO_TELEMETRY: '1', EXPO_PUBLIC_MDE_MODE: 'preview', ...(server ? { EXPO_PUBLIC_MDE_SERVER: server } : {}) };
    let log = '';
    for (const cmd of steps) {
      const r = await processes.run(cmd, { cwd: appDir, timeoutMs: 30 * 60_000, lowPriority: true, env });
      log += redact(`${cmd.join(' ')}\n${r.stdout}\n${r.stderr}\n`);
      if (r.timedOut || r.code !== 0) return report('phone build', { verdict: 'fail', say: r.timedOut ? 'The phone build took too long.' : `The phone build failed: ${firstError(log)}`, log });
    }
    return report('phone build', { verdict: 'pass', say: 'The app was built and installed on the simulator or phone.', log });
  }

  async function runFlows(model: AppModel, platform: Platform, appId: string): Promise<FlowResult> {
    const flows = flowsOf(model, appId);
    const dir = join(paths.trial, 'phone-flows');
    for (const f of flows) await writeAtomic(join(dir, f.file), f.yaml);
    const lacks = await missing([...NEEDS[platform], 'maestro']);
    if (lacks) return report('phone tests', { verdict: 'did-not-run', say: lacks, log: '', flows: flows.map((f) => ({ journey: f.journey, verdict: 'did-not-run' as const, say: lacks, gaps: f.gaps })) });
    const out: FlowResult['flows'] = [];
    let log = '';
    for (const f of flows) { // one simulator: one after another
      const r = await processes.run(['maestro', 'test', join(dir, f.file)], { cwd: dir, timeoutMs: 5 * 60_000, env: { MAESTRO_CLI_NO_ANALYTICS: '1' } });
      log += redact(r.stdout + r.stderr);
      const passed = r.code === 0 && !r.timedOut;
      // a flow with a step nobody could press proves only part of its journey
      out.push({ journey: f.journey, verdict: !passed ? 'fail' : f.gaps.length ? 'did-not-run' : 'pass', say: !passed ? firstError(r.stdout + r.stderr) : f.gaps.length ? `Only part of it ran. ${f.gaps.join(' ')}` : 'passed', gaps: f.gaps });
    }
    const verdict: Verdict = out.some((f) => f.verdict === 'fail') ? 'fail' : !out.length || out.some((f) => f.verdict === 'did-not-run') ? 'did-not-run' : 'pass';
    return report('phone tests', { verdict, say: `${out.filter((f) => f.verdict === 'pass').length} of ${out.length} journeys passed on the phone.`, log, flows: out });
  }

  async function shots(model: AppModel, platform: Platform, appId: string): Promise<ShotsResult> {
    const version = (): string => (state.hasBuild?.() ? state.build().app_version : '');
    const done = async (verdict: Verdict, say: string, screens: ScreenShot[], log = ''): Promise<ShotsResult> => {
      await recordShots(paths, platform, { verdict, say, screens }, deps.clock.now().toISOString(), version());
      return report('phone pictures', { verdict, say, log, screens });
    };
    const lacks = await missing([...NEEDS[platform], 'maestro']);
    if (lacks) return done('did-not-run', lacks, []);
    const device = await deviceFor(processes, paths.root, platform);
    if ('why' in device) return done('did-not-run', device.why, []);
    const taken = await takeShots({ processes, paths, model, platform, device: device.id, appId });
    const good = taken.screens.filter((s) => s.verdict === 'pass').length;
    return done(good > 0 && good === taken.screens.length ? 'pass' : 'did-not-run', `${good} of ${taken.screens.length} screens have a phone picture.`, taken.screens, taken.log);
  }

  /** prebuild writes native folders, so it works on a copy that keeps the installed libraries by a link */
  async function copyOfLive(): Promise<string> {
    const to = join(paths.trial, 'phone-build');
    await rm(to, { recursive: true, force: true });
    await cp(paths.live, to, { recursive: true, filter: (path) => !NOT_COPIED.has(relative(paths.live, path).split(sep)[0]!) });
    await symlink(paths.libraries, join(to, 'node_modules'));
    return to;
  }

  async function test(model: AppModel, platform: Platform, previewUrl?: string): Promise<{ build: PhoneResult; flows: FlowResult; shots: ShotsResult }> {
    const lacks = await missing(NEEDS[platform]);
    // a preview that listens on this computer only is opened to the network while the phone needs it
    const way = !lacks && previewUrl && new URL(previewUrl).hostname === '127.0.0.1' ? await openPreview(previewUrl, model.app.scheme, deps.nets) : null;
    // with no network at all a simulator still reaches this computer; the Android one calls it 10.0.2.2
    const server = way?.ok ? way.url : platform === 'android' ? previewUrl?.replace('127.0.0.1', '10.0.2.2') : previewUrl;
    try {
      const built: PhoneResult = lacks ? report('phone build', { verdict: 'did-not-run', say: lacks, log: '' })
        : await copyOfLive().then((copy) => build(copy, platform, server), (error: unknown) => report('phone build', { verdict: 'did-not-run', say: `The app could not be copied: ${redact(messageOf(error))}`, log: '' }));
      const flows: FlowResult = lacks || built.verdict === 'pass' ? await runFlows(model, platform, appIdOf(model))
        : { verdict: 'did-not-run', say: 'The phone tests did not run, because the phone build did not pass.', log: '', flows: [] };
      // the pictures need the app's server, so before the way to it closes
      const pictures: ShotsResult = lacks || built.verdict === 'pass' ? await shots(model, platform, appIdOf(model))
        : { verdict: 'did-not-run', say: 'No phone pictures were taken, because the phone build did not pass.', log: '', screens: [] };
      return { build: built, flows, shots: pictures };
    } finally {
      if (way?.ok) await way.stop();
    }
  }

  return { tools, build, runFlows, shots, link: (port, model) => phoneLink(port, model.app.scheme), open: (url, model, nets) => openPreview(url, model.app.scheme, nets), test };
}

/** Makes a running preview reachable from the network and says the address. `stop` closes it again. */
export async function openPreview(previewUrl: string, scheme: string, nets?: Parameters<typeof phoneLink>[2]): Promise<PhoneOpen> {
  const first = phoneLink(Number(new URL(previewUrl).port), scheme, nets);
  if (!first.ok) return first;
  try {
    const relay = await openRelay(previewUrl, new URL(first.url).hostname);
    const link = phoneLink(relay.port, scheme, nets);
    if (link.ok) return { ok: true, url: link.url, app: link.qr, say: link.say, stop: relay.stop };
    await relay.stop();
    return link;
  } catch (error) {
    return { ok: false, say: `The phone cannot be given the app: ${redact(messageOf(error))}` };
  }
}

const firstError = (log: string): string => redact(log.split('\n').find((l) => /error|fail/i.test(l))?.trim().slice(0, 300) ?? 'no reason was given');
