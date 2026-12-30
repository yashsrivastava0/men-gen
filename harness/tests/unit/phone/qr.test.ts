/** "Phone preview by QR code": what the harness draws is read back by an independent reader (zxing), not by us. */
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { prepareZXingModule, readBarcodes } from '../../../template/node_modules/zxing-wasm/dist/es/reader/index.js';
import { demoBuild } from '../../../scripts/demo-build.ts';
import type { CliContext, Harness } from '../../../src/cli/context.ts';
import { run } from '../../../src/cli/run.ts';
import { createWeb } from '../../../src/web/index.ts';

const stops: (() => Promise<unknown>)[] = [];
afterEach(async () => { for (const stop of stops.splice(0).reverse()) await stop(); });
beforeAll(async () => {
  const bytes = await readFile(join(import.meta.dirname, '../../../template/node_modules/zxing-wasm/dist/reader/zxing_reader.wasm'));
  await prepareZXingModule({ overrides: { wasmBinary: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer }, fireImmediately: true });
});

/** What a camera would see: dark squares of 4 pixels on white, with the white border a reader needs. */
async function scan(dark: boolean[][]): Promise<string> {
  const side = (dark.length + 8) * 4;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      if (dark[Math.floor(y / 4) - 4]?.[Math.floor(x / 4) - 4]) data.set([0, 0, 0], (y * side + x) * 4);
    }
  }
  const found = await readBarcodes({ data, width: side, height: side, colorSpace: 'srgb' } as ImageData, { formats: ['QRCode'] });
  return found[0]?.text ?? '';
}

describe('the QR code', () => {
  it('is read back as it was written, in every size the harness draws', async () => {
    const { qrOf } = await import('../../../src/web/qr.ts');
    for (const length of [1, 14, 15, 26, 27, 42, 43, 62, 63, 84, 85, 106]) {
      const text = `shelf://?server=http%3A%2F%2F192.168.100.200%3A65535&x=${'abcdefghij'.repeat(12)}`.slice(0, length);
      const dark = qrOf(text)!;
      expect(dark.length).toBe(dark[0]!.length);
      expect(await scan(dark), `${length} bytes`).toBe(text);
    }
    expect(await scan(qrOf('Grüße 🍞')!)).toBe('Grüße 🍞');
    expect(qrOf('a'.repeat(107))).toBeNull(); // longer than any link of ours: no picture rather than a wrong one
  });

  it('`phone <app>` prints it for the camera, both for the browser and for the installed app', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'qr-cli-'));
    stops.push(() => rm(dir, { recursive: true, force: true }));
    const demo = await demoBuild(join(dir, 'builds'));
    demo.snapshot.build.app_version = 'v1';
    await mkdir(demo.paths.root, { recursive: true });
    const url = 'http://192.168.1.5:5290';
    const app = `demo://?server=${encodeURIComponent(url)}`;
    const parts = {
      models: { load: async () => ({ app: { scheme: 'demo' } }) },
      gate: { startPreview: async () => ({ url: 'http://127.0.0.1:5290' }), stopPreview: async () => {} },
      phone: { tools: async () => [], test: async () => null, open: async () => ({ ok: true, url, app, say: 'Open it.', stop: async () => {} }) },
    };
    const state = { ...demo.state, build: () => demo.snapshot.build, lock: async () => ({ release: async () => {} }) };
    const lines: string[] = [];
    const ctx: CliContext = {
      out: (l) => lines.push(l), err: (l) => lines.push(l), env: {}, buildsDir: join(dir, 'builds'), loadConfig: async () => demo.config, ask: async () => null, openUrl: async () => {}, exitNow: () => {},
      onInterrupt: (fn) => { setImmediate(fn); return () => {}; },
      compose: async () => ({ ...demo, state, parts, close: async () => {} }) as unknown as Harness,
    };
    expect(await run(['phone', 'demo'], ctx)).toBe(0);
    // two half-blocks a line: a filled half is a white square
    const pictures = lines.join('\n').split(/\n(?![█▀▄ ]{21,}$)/m).map((part) => part.split('\n').filter((l) => /^[█▀▄ ]{21,}$/.test(l))).filter((rows) => rows.length > 10);
    const dark = pictures.map((rows) => rows.flatMap((row) => [[...row].map((c) => !'█▀'.includes(c)), [...row].map((c) => !'█▄'.includes(c))]));
    expect(await Promise.all(dark.map((d) => scan(d)))).toEqual([url, app]);
    expect(lines.join('\n')).not.toContain('no QR library');
  });

  it('the page shows both as pictures of its own server', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'qr-web-'));
    stops.push(() => rm(dir, { recursive: true, force: true }));
    const demo = await demoBuild(dir, { config: { live: false, settings: { tests: { min_pass_share: null } } } as never });
    demo.snapshot.preview.url = 'http://127.0.0.1:5290';
    const url = 'http://192.168.1.5:5290';
    const app = `demo://?server=${encodeURIComponent(url)}`;
    const web = await createWeb({
      ...demo, port: 0, models: { load: async () => ({}) as never },
      phone: { tools: async () => [], open: async () => ({ ok: true, url, app, say: 'Open it.', stop: async () => {} }), test: async () => ({ build: { verdict: 'pass', say: '' }, flows: { verdict: 'pass', say: '' } }) },
    });
    stops.push(() => web.stop());
    expect((await fetch(`${web.url}/api/phone/qr/web.svg`)).status).toBe(404); // no link, no picture
    const token = /content="([\w-]{20,})"/.exec(await (await fetch(web.url)).text())![1]!;
    await fetch(`${web.url}/api/act`, { method: 'POST', headers: { origin: web.url, 'x-harness-token': token }, body: JSON.stringify({ action: { do: 'phone', on: true } }) });
    for (const [name, text] of [['web', url], ['app', app]] as const) {
      const answer = await fetch(`${web.url}/api/phone/qr/${name}.svg`);
      expect(answer.headers.get('content-type')).toContain('image/svg+xml');
      const svg = await answer.text();
      const side = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)![1]) - 8;
      const dark = Array.from({ length: side }, () => Array<boolean>(side).fill(false));
      for (const [, x, y] of svg.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) dark[Number(y) - 4]![Number(x) - 4] = true;
      expect(await scan(dark), name).toBe(text);
    }
    // the panel draws both as pictures; the page's rules allow pictures only from itself
    expect((await fetch(`${web.url}/ui/phone.js`).then((r) => r.text()))).toMatch(/\/api\/phone\/qr\/[\s\S]*code\('web\.svg'[\s\S]*code\('app\.svg'/);
  });
});
