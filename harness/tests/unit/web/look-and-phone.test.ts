import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ChangeRecord, HarnessConfig } from '../../../src/contracts/index.ts';
import { createWeb, type PagePhone, type WebServer } from '../../../src/web/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

const config = { live: false, settings: { tests: { min_pass_share: null } } } as unknown as HarnessConfig;
let dir = '';
let demo: Awaited<ReturnType<typeof demoBuild>>;
let web: WebServer;
let stopped = 0;

const phone: PagePhone = {
  tools: async () => [],
  open: async (url) => ({ ok: true, url: `http://192.168.1.5:${new URL(url).port}`, app: 'demo://preview?server=x', say: 'Open it on the phone.', stop: async () => { stopped += 1; } }),
  test: async () => ({ build: { verdict: 'did-not-run', say: 'Xcode is not installed.' }, flows: { verdict: 'did-not-run', say: 'Maestro is not installed.' } }),
};

async function start(more: Partial<Parameters<typeof createWeb>[0]> = {}) {
  web = await createWeb({ ...demo, port: 0, ...more });
  const token = /content="([\w-]{20,})"/.exec(await (await fetch(web.url)).text())![1]!;
  return {
    act: async (action: Record<string, unknown>) => (await (await fetch(`${web.url}/api/act`, { method: 'POST', headers: { origin: web.url, 'x-harness-token': token }, body: JSON.stringify({ action }) })).json()) as { ok: boolean; say: string },
    get: async <T>(path: string) => (await (await fetch(web.url + path)).json()) as T,
  };
}
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'look-'));
  stopped = 0;
  demo = await demoBuild(dir, { config });
});
afterEach(async () => { await web.stop(); await rm(dir, { recursive: true, force: true }); });

async function change(id: string, kind: string, after: string): Promise<void> {
  demo.snapshot.changes.push({ id, wish: 'rounder corners', status: 'done', before_version: 'v1', after_version: after } as ChangeRecord);
  await mkdir(join(demo.paths.state, 'change-plans'), { recursive: true });
  await writeFile(join(demo.paths.state, 'change-plans', `${id}.json`), JSON.stringify({
    reading: { kind }, proof: { screen: 'SCR-001', before: `${id}-before.png`, after: `${id}-after.png`, changed: true, size: { before: '44 by 44', after: '56 by 56' } },
  }));
  await mkdir(join(demo.paths.shots, 'SCR-001'), { recursive: true });
  for (const name of [`${id}-before.png`, `${id}-after.png`]) await writeFile(join(demo.paths.shots, 'SCR-001', name), 'png');
  await demo.state.say({ from: 'user', text: 'rounder corners', change: id });
}
type Snap = { snapshot: { changes: { id: string; look: { before: string; after: string; decided: string | null; can_undo: boolean } | null }[] } };

describe('a change of looks on the page (design 8.5)', () => {
  it('shows before and after; Keep is remembered; only the newest version can be undone, by going back', async () => {
    demo.snapshot.build.app_version = 'v3';
    await change('chg_old', 'look', 'v2');
    await change('chg_new', 'look', 'v3');
    await change('chg_words', 'words', 'v3');
    const page = await start();
    const cards = async () => Object.fromEntries((await page.get<Snap>('/api/snapshot')).snapshot.changes.map((c) => [c.id, c.look]));
    const seen = await cards();
    expect(seen['chg_words']).toBeNull();
    expect(seen['chg_old']).toMatchObject({ can_undo: false, decided: null });
    expect(seen['chg_new']).toMatchObject({ can_undo: true, decided: null, before: '/api/shot/SCR-001/chg_new-before.png' });
    expect((await fetch(web.url + seen['chg_new']!.after)).status).toBe(200);

    expect(await page.act({ do: 'undo', change: 'chg_old' })).toMatchObject({ ok: false, say: expect.stringContaining('newer version') });
    expect(await page.act({ do: 'undo', change: 'chg_words' })).toMatchObject({ ok: false });
    expect(demo.acts).toEqual([]);
    expect(await page.act({ do: 'undo', change: 'chg_new' })).toMatchObject({ ok: true });
    expect(demo.acts).toEqual([{ do: 'restore', version: 'v1', data: 'keep' }]);
    expect((await cards())['chg_new']!.decided).toBe('undone');
    expect(await page.act({ do: 'keep', change: 'chg_new' })).toMatchObject({ ok: false });

    expect(await page.act({ do: 'keep', change: 'chg_old' })).toMatchObject({ ok: true, say: 'Kept. It stays in v2.' });
    expect((await cards())['chg_old']!.decided).toBe('kept');
  });
});

describe('the phone panel (design 8.4)', () => {
  type Status = { available: boolean; say: string; link: { url: string } | null; test: { running: boolean; build: { verdict: string; say: string } | null; flows: { verdict: string } | null } | null };

  it('without the phone service it says so and opens nothing', async () => {
    const page = await start();
    expect(await page.get<Status>('/api/phone')).toMatchObject({ available: false, link: null, say: expect.stringContaining('not connected') });
    expect(await page.act({ do: 'phone', on: true })).toMatchObject({ ok: false });
  });

  it('gives the link of the preview, closes it again and with the page, and shows did-not-run with the reason', async () => {
    const models = { load: async () => ({}) as never };
    const page = await start({ phone, models });
    expect(await page.act({ do: 'phone', on: true })).toMatchObject({ ok: false, say: expect.stringContaining('no preview yet') });
    demo.snapshot.preview.url = 'http://127.0.0.1:5290';
    expect(await page.act({ do: 'phone', on: true })).toMatchObject({ ok: true });
    expect((await page.get<Status>('/api/phone')).link).toMatchObject({ url: 'http://192.168.1.5:5290' });
    await page.act({ do: 'phone', on: false });
    expect(stopped).toBe(1);

    expect(await page.act({ do: 'phone-test', platform: 'ios' })).toMatchObject({ ok: true });
    await expect.poll(async () => (await page.get<Status>('/api/phone')).test?.running).toBe(false);
    expect((await page.get<Status>('/api/phone')).test).toMatchObject({ build: { verdict: 'did-not-run', say: 'Xcode is not installed.' }, flows: { verdict: 'did-not-run' } });

    await page.act({ do: 'phone', on: true });
    await web.stop();
    expect(stopped).toBe(2);
  });
});
