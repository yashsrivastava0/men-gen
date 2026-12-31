import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

let dir = '';
let lines: string[] = [];
let did: string[] = [];
let ctx: CliContext;
let demo: Awaited<ReturnType<typeof demoBuild>>;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'phone-cli-'));
  lines = [];
  did = [];
  demo = await demoBuild(join(dir, 'builds'));
  demo.snapshot.build.app_version = 'v1';
  await mkdir(demo.paths.root, { recursive: true });
  const parts = {
    models: { load: async () => ({ app: { scheme: 'demo' } }) },
    gate: { startPreview: async () => (did.push('start'), { url: 'http://127.0.0.1:5290' }), stopPreview: async () => void did.push('stop') },
    phone: {
      tools: async () => [{ tool: 'xcode', found: false, say: 'Xcode is not installed, so no iPhone app can be built here.' }],
      test: async () => ({ build: { verdict: 'did-not-run', say: 'Xcode is not installed.' }, flows: { verdict: 'did-not-run', say: 'Maestro is not installed.' }, shots: { verdict: 'did-not-run', say: 'No device to take pictures from.' } }),
      open: async () => ({ ok: true, url: 'http://192.168.1.5:5290', app: 'demo://preview?server=x', say: 'Open it on the phone.', stop: async () => void did.push('closed') }),
    },
  };
  const state = { ...demo.state, build: () => demo.snapshot.build, lock: async () => ({ release: async () => {} }) };
  ctx = {
    out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => demo.config, ask: async () => null, openUrl: async () => {}, exitNow: () => {},
    onInterrupt: (fn) => { setImmediate(fn); return () => {}; }, // Ctrl+C at once
    compose: async () => ({ ...demo, state, parts, close: async () => {} }) as unknown as Harness,
  };
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('phone <app>', () => {
  it('shows the link until Ctrl+C, with a QR code to scan, then closes it and the preview', async () => {
    expect(await run(['phone', 'demo'], ctx)).toBe(0);
    const text = lines.join('\n');
    expect(text).toContain('Missing  Xcode is not installed');
    expect(text).toContain('Phone    http://192.168.1.5:5290');
    expect(text).toContain('Scan with the camera of the phone');
    expect(did).toEqual(['start', 'closed', 'stop']);
  });
  it('with a platform and no phone SDK it says did not run, and does not end as if it had passed', async () => {
    expect(await run(['phone', 'demo', '--platform', 'ios'], ctx)).toBe(6);
    expect(lines.join('\n')).toContain('Build    did not run: Xcode is not installed.');
    expect(lines.join('\n')).toContain('Tests    did not run: Maestro is not installed.');
    expect(lines.join('\n')).toContain('Pictures    did not run: No device');
  });
  it('refuses a wrong platform and an app that is not finished', async () => {
    expect(await run(['phone', 'demo', '--platform', 'windows'], ctx)).toBe(5);
    demo.snapshot.build.app_version = 'v0';
    expect(await run(['phone', 'demo'], ctx)).toBe(6);
    expect(did).toEqual([]);
  });
});
