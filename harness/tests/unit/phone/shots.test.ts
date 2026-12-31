/** Requirement 10: a picture of each screen from a simulator or phone. The device commands are fake; no device is needed. */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { AppModel, Processes, RunResult } from '../../../src/contracts/index.ts';
import { buildPaths, exists, FakeClock, readJson } from '../../../src/core/index.ts';
import { createPhone, shotFlow, type PhoneDeps } from '../../../src/phone/index.ts';
import { phoneShots } from '../../../src/web/shots.ts';

const stops: (() => Promise<unknown>)[] = [];
afterEach(async () => { for (const stop of stops.splice(0)) await stop(); });

const screen = (id: string, path: string, sign_in: string, who: string[] = []) => ({ id, path, sign_in, who, works_on: [], title: id });
const model = {
  app: { scheme: 'toolshelf' }, journeys: {}, removed: [], roles: { 'ROL-001': { name: 'Neighbour' }, 'ROL-002': { name: 'Keeper' } },
  demo: { rows: [
    { thing: 'Person', set: 'typical', values: { id: 'person-ada', role: 'Neighbour' } },
    { thing: 'Person', set: 'typical', values: { id: 'person-kim', role: 'Keeper' } },
    { thing: 'Tool', set: 'typical', values: { id: 'tool-drill' } },
  ] },
  screens: { 'SCR-001': screen('SCR-001', '/sign-in', 'not_needed'), 'SCR-002': screen('SCR-002', '/tools/:tool_id', 'needed', ['ROL-002']) },
} as unknown as AppModel;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

/** `device`: what the device list answers. `maestro`: what a flow does; by default it takes its picture. */
async function service(o: { device?: string; maestro?: (screen: string) => 'picture' | 'nothing' | 'fail'; missing?: string } = {}) {
  const root = await mkdtemp(join(tmpdir(), 'phone-shots-'));
  stops.push(() => rm(root, { recursive: true, force: true }));
  const paths = buildPaths(root, 'app');
  await mkdir(join(paths.live, 'frontend'), { recursive: true });
  const ran: string[][] = [];
  const has: Record<string, string> = { xcodebuild: 'Xcode 26.0', 'xcrun simctl list devices available': 'iPhone (0A1B2C3D-0A1B-0A1B-0A1B-0A1B2C3D4E5F)', maestro: '2.0.1' };
  const processes = { run: async (cmd: string[], at: { cwd: string }) => {
    ran.push(cmd);
    const done = (more: Partial<RunResult>) => ({ code: 0, stdout: '', stderr: '', timedOut: false, ms: 1, ...more });
    if (cmd[0] === o.missing) throw new Error('ENOENT');
    if (cmd.join(' ') === 'xcrun simctl list devices booted') return done({ stdout: o.device ?? '    iPhone 17 (0A1B2C3D-0A1B-0A1B-0A1B-0A1B2C3D4E5F) (Booted)' });
    if (cmd[0] === 'maestro' && cmd.includes('test')) {
      const id = cmd.at(-1)!.split('/').at(-1)!.replace('.yaml', '');
      const what = o.maestro?.(id) ?? 'picture';
      if (what === 'picture') await writeFile(join(at.cwd, `${id}.png`), PNG);
      return done(what === 'fail' ? { code: 1, stdout: `Assertion failed: id ${id} is not visible` } : {});
    }
    return done({ stdout: has[cmd.join(' ')] ?? has[cmd[0]!] ?? '' });
  } } as unknown as Processes;
  const state = { log: () => undefined, hasBuild: () => true, build: () => ({ app_version: 'v3' }) };
  const phone = createPhone({ paths, config: {}, clock: new FakeClock(), state, processes } as unknown as PhoneDeps);
  const picture = (id: string) => join(paths.shots, id, 'real-phone-ios.png');
  return { phone, paths, ran, picture, flowsRun: () => ran.filter((c) => c[0] === 'maestro' && c.includes('test')) };
}

describe('phone pictures', () => {
  it('with no simulator running it did not run: no flow, no picture, never a pass', async () => {
    const s = await service({ device: '== Devices ==' });
    const r = await s.phone.shots(model, 'ios', 'app.mobigen.toolshelf');
    expect(r).toMatchObject({ verdict: 'did-not-run', say: 'No iPhone simulator is running.', screens: [] });
    expect(s.flowsRun()).toEqual([]);
    expect(await phoneShots(s.paths, 'SCR-001')).toEqual({ pictures: [], say: 'iPhone: did not run. No iPhone simulator is running.' });
  });
  it('without Maestro it did not run', async () => {
    const s = await service({ missing: 'maestro' });
    expect(await s.phone.shots(model, 'ios', 'a.b')).toMatchObject({ verdict: 'did-not-run', say: expect.stringContaining('Maestro is not installed') });
  });
  it('takes one picture for each screen on the running simulator and keeps it beside the browser ones', async () => {
    const s = await service();
    const r = await s.phone.shots(model, 'ios', 'app.mobigen.toolshelf');
    expect(r).toMatchObject({ verdict: 'pass', say: '2 of 2 screens have a phone picture.' });
    expect(s.flowsRun().map((c) => c.slice(0, 4))).toEqual(Array(2).fill(['maestro', '--device', '0A1B2C3D-0A1B-0A1B-0A1B-0A1B2C3D4E5F', 'test']));
    expect(await readFile(s.picture('SCR-002'))).toEqual(PNG);
    const seen = await phoneShots(s.paths, 'SCR-002');
    expect(seen).toMatchObject({ say: '', pictures: [{ url: '/api/shot/SCR-002/real-phone-ios.png', label: 'iPhone, app v3' }] });
  });
  it('a screen that does not come up, or leaves no picture, did not run; an old picture is not kept as new', async () => {
    let second = false;
    const s = await service({ maestro: (id) => (!second ? 'picture' : id === 'SCR-001' ? 'fail' : 'nothing') });
    await s.phone.shots(model, 'ios', 'a.b');
    second = true;
    const r = await s.phone.shots(model, 'ios', 'a.b');
    expect(r).toMatchObject({ verdict: 'did-not-run', say: '0 of 2 screens have a phone picture.' });
    expect(r.screens).toMatchObject([{ screen: 'SCR-001', say: expect.stringContaining('not visible') }, { screen: 'SCR-002', say: 'The flow ran, but it left no picture.' }]);
    expect(await exists(s.picture('SCR-001'))).toBe(false);
    expect((await phoneShots(s.paths, 'SCR-001')).say).toContain('did not run. The screen did not come up');
    expect(Object.keys((await readJson<{ ios: { screens: object } }>(join(s.paths.state, 'phone-shots.json'))).ios.screens)).toEqual(['SCR-001', 'SCR-002']);
  });
  it('one screen without a picture means the run is not a pass', async () => {
    const s = await service({ maestro: (id) => (id === 'SCR-001' ? 'picture' : 'fail') });
    expect((await s.phone.shots(model, 'ios', 'a.b')).verdict).toBe('did-not-run');
    expect(await exists(s.picture('SCR-001'))).toBe(true);
  });
  it('the build and test of a phone takes the pictures too', async () => {
    const s = await service();
    const r = await s.phone.test(model, 'ios');
    expect([r.build.verdict, r.shots.verdict, r.shots.screens.length]).toEqual(['pass', 'pass', 2]);
  });
  it('the flow signs in with a demo user who may open the screen and proves the screen before the picture', () => {
    const flow = shotFlow(model, model.screens['SCR-002']!, 'a.b', 'ios') as { yaml: string };
    expect(flow.yaml).toContain('id: "demo.user:person-kim"');
    expect(flow.yaml).toContain('- openLink: "toolshelf://tools/tool-drill"');
    expect(flow.yaml.indexOf('id: "SCR-002"')).toBeLessThan(flow.yaml.indexOf('- takeScreenshot: "SCR-002"'));
    expect((shotFlow(model, model.screens['SCR-001']!, 'a.b', 'android') as { yaml: string }).yaml).toContain('id: "demo.user.nobody"');
    const nobody = { ...model, demo: { rows: [] } } as unknown as AppModel;
    expect(shotFlow(nobody, model.screens['SCR-002']!, 'a.b', 'ios')).toEqual({ why: expect.stringContaining('nobody who may open') });
    expect(shotFlow(model, { ...model.screens['SCR-001']!, path: '/x/:box_id' }, 'a.b', 'ios')).toEqual({ why: expect.stringContaining('box_id') });
  });
});
