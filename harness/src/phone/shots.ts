/**
 * A picture of each screen from a running simulator or an attached phone, kept beside the browser pictures (requirement
 * 10). One short Maestro flow for each screen: sign in with the demo panel, open the screen's own link, wait for the
 * screen's frame, take the picture. A screen without a picture is `did-not-run` with the reason, never a pass.
 */
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, BuildPaths, Processes, ScreenModel, Verdict } from '../contracts/index.ts';
import { readJson, redact, writeAtomic } from '../core/index.ts';

export type ShotPlatform = 'ios' | 'android';
export interface ScreenShot { screen: string; verdict: Verdict; say: string }

/** src/web/screen.ts reads these two names. */
export const SHOT_RECORD = 'phone-shots.json';
export const shotName = (platform: ShotPlatform): string => `real-phone-${platform}.png`;

const DEVICES: Record<ShotPlatform, { cmd: string[]; one: RegExp; none: string }> = {
  ios: { cmd: ['xcrun', 'simctl', 'list', 'devices', 'booted'], one: /\(([0-9A-F-]{36})\) \(Booted\)/i, none: 'No iPhone simulator is running.' },
  android: { cmd: ['adb', 'devices'], one: /^(\S+)\tdevice\r?$/m, none: 'No Android emulator is running and no phone is attached.' },
};

/** The running simulator or attached phone to take pictures on, or why there is none. */
export async function deviceFor(processes: Processes, cwd: string, platform: ShotPlatform): Promise<{ id: string } | { why: string }> {
  const { cmd, one, none } = DEVICES[platform];
  const r = await processes.run(cmd, { cwd, timeoutMs: 20_000 }).catch(() => null);
  const id = r && r.code === 0 ? one.exec(r.stdout)?.[1] : undefined;
  return id ? { id } : { why: none };
}

const plain = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const quote = (s: string): string => JSON.stringify(s); // a JSON string is a valid YAML string

/** The flow that brings one screen up and takes its picture, or why it cannot be written. */
export function shotFlow(model: AppModel, screen: ScreenModel, appId: string, platform: ShotPlatform): { yaml: string } | { why: string } {
  const rows = (model.demo?.rows ?? []).filter((r) => r.set === 'typical' && typeof r.values['id'] === 'string');
  const roles = new Set(screen.who.flatMap((id) => [id, model.roles?.[id]?.name ?? id]));
  const user = rows.find((r) => typeof r.values['role'] === 'string' && (!roles.size || roles.has(r.values['role'] as string)))?.values['id'] as string | undefined;
  if (screen.sign_in === 'needed' && !user) return { why: 'The demo data has nobody who may open this screen.' };

  let why = '';
  const path = screen.path.replace(/:(\w+)|\{(\w+)\}/g, (_, a: string | undefined, b: string | undefined) => {
    const name = a ?? b!;
    const thing = plain(name.replace(/_?(id|key)$/i, '') || (screen.works_on?.[0] ?? ''));
    const row = rows.find((r) => plain(r.thing) === thing);
    if (!row) why = `The demo data has nothing to put in place of ${name} in the address of this screen.`;
    return encodeURIComponent(String(row?.values['id'] ?? ''));
  });
  if (why) return { why };

  const as = screen.sign_in === 'not_needed' || !user ? 'demo.user.nobody' : `demo.user:${user}`;
  const lines = [
    `appId: ${quote(appId)}`, `name: ${quote(`${screen.id} picture`)}`, '---', '- launchApp:', '    clearState: true',
    '- tapOn:', '    id: "demo.open"', '- tapOn:', `    id: ${quote(as)}`, '- tapOn:', '    id: "demo.close"',
    `- openLink: ${quote(`${model.app.scheme}://${path.replace(/^\/+/, '')}`)}`,
    // the iPhone asks first whether the link may open the app
    ...(platform === 'ios' ? ['- runFlow:', '    when:', '      visible: "Open"', '    commands:', '      - tapOn: "Open"'] : []),
    '- extendedWaitUntil:', '    visible:', `      id: ${quote(screen.id)}`, '    timeout: 15000',
    '- waitForAnimationToEnd', `- takeScreenshot: ${quote(screen.id)}`,
  ];
  return { yaml: `${lines.join('\n')}\n` };
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const firstError = (log: string): string => redact(log.split('\n').find((l) => /error|fail|not (visible|found)/i.test(l))?.trim().slice(0, 200) ?? 'no reason was given');

/** Takes the pictures one after another (there is one device) and puts each into shots/<screen>/. */
export async function takeShots(o: { processes: Processes; paths: BuildPaths; model: AppModel; platform: ShotPlatform; device: string; appId: string }): Promise<{ screens: ScreenShot[]; log: string }> {
  const dir = join(o.paths.trial, 'phone-shots', o.platform);
  await rm(dir, { recursive: true, force: true });
  const screens: ScreenShot[] = [];
  let log = '';
  for (const screen of Object.values(o.model.screens).filter((s) => !o.model.removed?.includes(s.id)).sort((a, b) => a.id.localeCompare(b.id))) {
    const no = (say: string): number => screens.push({ screen: screen.id, verdict: 'did-not-run', say });
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(screen.id)) { no('This is not a screen ID that can name a folder.'); continue; }
    const kept = join(o.paths.shots, screen.id, shotName(o.platform));
    await rm(kept, { force: true }); // an older picture is never shown as this run's
    const flow = shotFlow(o.model, screen, o.appId, o.platform);
    if ('why' in flow) { no(flow.why); continue; }
    const file = join(dir, `${screen.id}.yaml`);
    await writeAtomic(file, flow.yaml);
    const r = await o.processes.run(['maestro', '--device', o.device, 'test', file], { cwd: dir, timeoutMs: 3 * 60_000, env: { MAESTRO_CLI_NO_ANALYTICS: '1' } })
      .catch((error: unknown) => ({ code: 1, stdout: '', stderr: String(error), timedOut: false, ms: 0 }));
    log += redact(r.stdout + r.stderr);
    if (r.code !== 0 || r.timedOut) { no(`The screen did not come up on the phone, so there is no picture: ${r.timedOut ? 'it took too long' : firstError(r.stdout + r.stderr)}`); continue; }
    const taken = join(dir, `${screen.id}.png`);
    const head = await readFile(taken).then((b) => b.subarray(0, PNG.length), () => null);
    if (!head?.equals(PNG)) { no('The flow ran, but it left no picture.'); continue; }
    await mkdir(join(o.paths.shots, screen.id), { recursive: true });
    await copyFile(taken, kept);
    screens.push({ screen: screen.id, verdict: 'pass', say: 'A picture was taken on the phone.' });
  }
  return { screens, log };
}

interface Kept { verdict: Verdict; say: string; at: string; screens: Record<string, { verdict: Verdict; say: string; at: string; version: string }> }

/** What the last run for a platform said; a run that could not happen keeps what is known of the screens. */
export async function recordShots(paths: BuildPaths, platform: ShotPlatform, r: { verdict: Verdict; say: string; screens: ScreenShot[] }, at: string, version: string): Promise<void> {
  const file = join(paths.state, SHOT_RECORD);
  const all = await readJson<Partial<Record<ShotPlatform, Kept>>>(file).catch(() => ({}) as Partial<Record<ShotPlatform, Kept>>);
  const screens = { ...all[platform]?.screens };
  for (const s of r.screens) screens[s.screen] = { verdict: s.verdict, say: s.say, at, version };
  await writeAtomic(file, `${JSON.stringify({ ...all, [platform]: { verdict: r.verdict, say: r.say, at, screens } }, null, 2)}\n`);
}
