import { mkdtemp, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AppModel, Processes, RunResult } from '../../../src/contracts/index.ts';
import { buildPaths, FakeClock } from '../../../src/core/index.ts';
import { createPhone, flowsOf, phoneLink } from '../../../src/phone/index.ts';
import type { PhoneDeps } from '../../../src/phone/index.ts';

const MODEL = join(import.meta.dirname, '../../fixtures/reference-app/model');
async function reference(): Promise<AppModel> {
  const app = JSON.parse(await readFile(join(MODEL, 'app.json'), 'utf8')) as AppModel;
  app.screens = {};
  for (const f of await readdir(join(MODEL, 'screens'))) app.screens[f.replace('.json', '')] = JSON.parse(await readFile(join(MODEL, 'screens', f), 'utf8'));
  return app;
}
async function phone(run: (cmd: string[]) => Partial<RunResult> | Error) {
  const root = await mkdtemp(join(tmpdir(), 'phone-'));
  const ran: string[][] = [];
  const processes = { run: async (cmd: string[]) => {
    ran.push(cmd);
    const r = run(cmd);
    if (r instanceof Error) throw r;
    return { code: 0, stdout: '', stderr: '', timedOut: false, ms: 1, ...r };
  } } as unknown as Processes;
  const deps = { paths: buildPaths(root, 'app'), config: {}, clock: new FakeClock(), state: { log: () => undefined }, processes } as unknown as PhoneDeps;
  return { service: createPhone(deps), ran, root };
}

describe('phone', () => {
  it('without the phone tools nothing passes: every answer is did-not-run with the reason', async () => {
    const { service, ran } = await phone(() => new Error('ENOENT'));
    const build = await service.build('/tmp/copy', 'ios');
    expect(build.verdict).toBe('did-not-run');
    expect(build.say).toContain('Xcode is not installed');
    const flows = await service.runFlows(await reference(), 'android', 'com.example.app');
    expect(flows.verdict).toBe('did-not-run');
    expect(flows.flows.every((f) => f.verdict === 'did-not-run')).toBe(true);
    expect(ran.some((c) => c.includes('prebuild') || c[1] === 'test')).toBe(false);
  });
  it('a program that answers with an error (the xcodebuild stub of a Mac without Xcode) is missing', async () => {
    const { service } = await phone((c) => (c[0] === 'xcodebuild' ? { code: 1, stderr: 'xcode-select: error' } : { code: 0, stdout: '' }));
    expect((await service.tools()).every((t) => !t.found)).toBe(true);
  });
  it('writes one flow for each journey of the model, the same bytes each time, using only IDs the model has', async () => {
    const model = await reference();
    const flows = flowsOf(model, 'com.example.app');
    expect(flows.map((f) => f.journey)).toEqual(Object.keys(model.journeys).sort());
    expect(flows).toEqual(flowsOf(model, 'com.example.app'));
    for (const id of flows.flatMap((f) => [...f.yaml.matchAll(/id: "([^"]+)"/g)].map((m) => m[1]!))) {
      const s = model.screens[id.split('.')[0]!]!;
      expect(Object.keys({ ...s.parts, ...s.inputs, ...s.actions })).toContain(id);
    }
  });
  it('gives a phone only an address of the local network', () => {
    const net = (address: string) => ({ en0: [{ address, family: 'IPv4', internal: false }] }) as never;
    expect(phoneLink(4000, 'app', net('192.168.1.5'))).toMatchObject({ ok: true, url: 'http://192.168.1.5:4000' });
    expect(phoneLink(4000, 'app', net('81.2.69.142')).ok).toBe(false);
  });
});
