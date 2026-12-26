/**
 * The phone: which tools are here, a local development build, phone tests, and the address for a phone on the same Wi-Fi
 * (design 3.10, 7, 8.4). Nothing is uploaded, nothing goes to a store. What cannot run answers `did-not-run` with the reason.
 */
import { join } from 'node:path';
import type { AppModel, BuildPaths, Clock, HarnessConfig, Processes, StateStore, Verdict } from '../contracts/index.ts';
import { redact, writeAtomic } from '../core/index.ts';
import { phoneLink } from './address.ts';
import { flowsOf } from './flows.ts';
import type { PhoneTool, ToolState } from './tools.ts';
import { findTools } from './tools.ts';

export { flowOf, flowsOf } from './flows.ts';
export type { Flow } from './flows.ts';
export { lanAddress, phoneLink } from './address.ts';
export type { PhoneTool, ToolState } from './tools.ts';

export type Platform = 'ios' | 'android';
export interface PhoneResult { verdict: Verdict; say: string; log: string }
export interface FlowResult extends PhoneResult { flows: { journey: string; verdict: Verdict; say: string; gaps: string[] }[] }
export interface PhoneDeps { paths: BuildPaths; config: HarnessConfig; clock: Clock; state: StateStore; processes: Processes; [more: string]: unknown }
export interface PhoneService {
  tools(): Promise<ToolState[]>;
  /** a development build on this computer, from the copy in `appDir` (never live itself: prebuild writes native folders) */
  build(appDir: string, platform: Platform): Promise<PhoneResult>;
  runFlows(model: AppModel, platform: Platform, appId: string): Promise<FlowResult>;
  link(port: number, model: AppModel): ReturnType<typeof phoneLink>;
}

const NEEDS: Record<Platform, PhoneTool[]> = { ios: ['xcode', 'simulator'], android: ['android', 'java'] };

export function createPhone(deps: PhoneDeps): PhoneService {
  const { processes, paths, state } = deps;
  const tools = () => findTools(processes, paths.root);
  const missing = async (names: PhoneTool[]) => (await tools()).filter((t) => names.includes(t.tool) && !t.found).map((t) => t.say).join(' ');
  const report = <T extends PhoneResult>(what: string, r: T): T => {
    state.log({ kind: 'process', result: r.verdict === 'pass' ? 'pass' : r.verdict, what, say: r.say });
    return r;
  };

  async function build(appDir: string, platform: Platform): Promise<PhoneResult> {
    const lacks = await missing(NEEDS[platform]);
    if (lacks) return report('phone build', { verdict: 'did-not-run', say: lacks, log: '' });
    if (appDir === paths.live) return report('phone build', { verdict: 'did-not-run', say: 'A phone build needs its own copy of the app, not the published one.', log: '' });
    const steps = [
      ['node_modules/.bin/expo', 'prebuild', '--platform', platform, '--no-install'],
      platform === 'ios' ? ['node_modules/.bin/expo', 'run:ios', '--no-bundler'] : ['node_modules/.bin/expo', 'run:android', '--no-bundler'],
    ];
    let log = '';
    for (const cmd of steps) {
      const r = await processes.run(cmd, { cwd: appDir, timeoutMs: 30 * 60_000, lowPriority: true, env: { EXPO_NO_TELEMETRY: '1' } });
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

  return { tools, build, runFlows, link: (port, model) => phoneLink(port, model.app.scheme) };
}

const firstError = (log: string): string => redact(log.split('\n').find((l) => /error|fail/i.test(l))?.trim().slice(0, 300) ?? 'no reason was given');
