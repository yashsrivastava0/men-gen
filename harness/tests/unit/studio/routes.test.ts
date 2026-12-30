import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FaultRecord, HarnessConfig } from '../../../src/contracts/index.ts';
import { listLive } from '../../../src/studio/files.ts';
import { mountStudio, STUDIO_CSP } from '../../../src/studio/routes.ts';
import { createWeb, type WebServer } from '../../../src/web/index.ts';
import { SAFE_HEADERS } from '../../../src/web/guard.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

const config = { live: false, settings: { tests: { min_pass_share: null } } } as unknown as HarnessConfig;
const KEY = `sk-${'a1B2'.repeat(6)}`; // made up, shaped like a key
let dir = '';
let demo: Awaited<ReturnType<typeof demoBuild>>;
let web: WebServer;
let faults: FaultRecord[] = [];

const put = async (root: string, path: string, data: string | Uint8Array) => {
  await mkdir(join(root, path, '..'), { recursive: true });
  await writeFile(join(root, path), data);
};

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'studio-'));
  demo = await demoBuild(join(dir, 'builds'), { config });
  faults = [];
  demo.state.faults = () => faults;
  const dist = join(dir, 'dist');
  await put(dist, 'index.html', '<meta name="harness-token" content="__TOKEN__"><div id="root"></div>');
  await put(dist, 'favicon.svg', '<svg/>');
  await put(dist, 'assets/index-Ab_1.js', 'export {};');
  await put(dist, 'assets/editor.worker-x.js', 'self.onmessage = null;');
  await put(dir, 'outside.js', 'outside');
  await symlink(join(dir, 'outside.js'), join(dist, 'assets/out.js'));
  web = await createWeb({ ...demo, port: 0, mount: (app, { token }) => mountStudio(app, { paths: demo.paths, state: demo.state, token, dist }) });
});
afterEach(async () => { await web.stop(); await rm(dir, { recursive: true, force: true }); });

const get = (path: string) => fetch(web.url + path);
const fileOf = (path: string) => get(`/api/studio/file?path=${path}`);
const raw = (path: string, host: string, method = 'GET') => new Promise<number>((resolve, reject) => {
  request({ host: '127.0.0.1', port: web.port, path, method, headers: { host } }, (r) => { r.resume(); resolve(r.statusCode!); }).on('error', reject).end();
});

async function app(): Promise<string> {
  const live = demo.paths.live;
  await put(live, 'app/index.tsx', 'export default 1;\n');
  await put(live, 'shared/model/app.json', '{}');
  await put(live, 'node_modules/x/index.js', 'x');
  await put(live, '.git/config', 'x');
  await put(live, '.expo/a.json', 'x');
  await put(live, '.env', 'A=1');
  await put(live, 'server/.ENV.local', 'A=1');
  await put(live, 'keys/app.pem', 'x');
  await put(live, 'google-services.json', '{}');
  await put(dir, 'outside/secret.txt', 'outside');
  await symlink(join(dir, 'outside/secret.txt'), join(live, 'leak.txt'));
  await symlink(join(dir, 'outside'), join(live, 'leakdir'));
  await symlink(join(live, '.env'), join(live, 'innocent.txt'));
  await symlink(join(live, 'app/index.tsx'), join(live, 'alias.tsx'));
  return live;
}

describe('the file list', () => {
  it('says so while live/ does not exist', async () => {
    expect(await (await get('/api/studio/files')).json()).toEqual({ live: false, files: [], truncated: false });
    expect((await fileOf('app/index.tsx')).status).toBe(404);
  });
  it('leaves out libraries, git, secrets and every link', async () => {
    const live = await app();
    const list = await (await get('/api/studio/files')).json();
    expect(list.files.map((f: { path: string }) => f.path)).toEqual(['app/index.tsx', 'shared/model/app.json']);
    expect(list).toMatchObject({ live: true, truncated: false });
    expect(list.files[0]).toMatchObject({ size: 18, mtime: expect.any(Number) });
    expect(await listLive(live, 1)).toMatchObject({ truncated: true, files: [{ path: 'app/index.tsx' }] });
  });
});

describe('one file', () => {
  it('gives the text, redacted, also through a link that stays inside', async () => {
    await app();
    await put(demo.paths.live, 'app/key.ts', `const k = '${KEY}';\n`);
    expect(await (await fileOf('app/index.tsx')).json()).toMatchObject({ path: 'app/index.tsx', text: 'export default 1;\n', size: 18 });
    expect((await (await fileOf('alias.tsx')).json()).text).toBe('export default 1;\n');
    const hidden = (await (await fileOf('app/key.ts')).json()).text;
    expect(hidden).toContain('[hidden key]');
    expect(hidden).not.toContain(KEY);
  });
  it('refuses every way out', async () => {
    await app();
    for (const path of ['', '..', '../state/x', 'app/../../x', '%2e%2e%2foutside%2fsecret.txt', 'app/%2E%2E/%2E%2E/x', './app/index.tsx', 'app//index.tsx', '/etc/passwd', '%2Fetc%2Fpasswd', 'app%5C..%5Cx', 'a%00b']) {
      const answer = await fileOf(path);
      expect(answer.status, path).toBe(400);
      expect(await answer.json()).toMatchObject({ ok: false, say: expect.any(String) });
    }
    expect((await fileOf('%252e%252e%252foutside%252fsecret.txt')).status).toBe(404); // encoded twice is only a name
    for (const path of ['leak.txt', 'leakdir/secret.txt']) expect((await fileOf(path)).status, path).toBe(403);
  });
  it('refuses secrets, also through a link inside the app', async () => {
    await app();
    for (const path of ['.env', 'server/.ENV.local', 'innocent.txt', '.git/config', 'node_modules/x/index.js', 'keys/app.pem', 'google-services.json', 'prod.env', 'id_rsa.pub', 'secrets.ts']) {
      const answer = await fileOf(path);
      expect(answer.status, path).toBe(403);
      expect(await answer.text()).not.toContain('A=1');
    }
  });
  it('refuses the too large, the binary, the not UTF-8, the folder and the FIFO', async () => {
    const live = await app();
    await put(live, 'big.txt', 'a'.repeat(1_000_001));
    await put(live, 'edge.txt', 'a'.repeat(1_000_000));
    await put(live, 'bin.dat', new Uint8Array([65, 0, 66]));
    await put(live, 'latin.txt', new Uint8Array([0xc3, 0x28]));
    execFileSync('mkfifo', [join(live, 'pipe')]);
    for (const [path, status] of [['big.txt', 413], ['edge.txt', 200], ['bin.dat', 415], ['latin.txt', 415], ['app', 404], ['pipe', 404], ['nope.ts', 404]] as const) {
      expect((await fileOf(path)).status, path).toBe(status);
    }
  });
});

describe('faults', () => {
  const fault = (id: string, at: string, message = 'It broke.'): FaultRecord => ({
    id, key: id, group: id, screen: 'SCR-001', check: 'TS2339', file: 'app/index.tsx', symbol: null, code: 'x', message, expected: null, got: null,
    book_lines: [], sorted_as: 'app', status: 'open', attempts: 1, first_seen: at, last_seen: at,
  });
  it('come newest first, redacted, with their own fault file only', async () => {
    faults = [fault('flt_old', '2026-01-01', `key ${KEY}`), fault('flt_new', '2026-02-01'), fault('flt_link', '2025-01-01'), fault('../x', '2024-01-01')];
    await put(demo.paths.logs, 'faults/flt_old.md', `# Fault\n${KEY}\n${'x'.repeat(9000)}`);
    await put(dir, 'outside.md', 'outside');
    await symlink(join(dir, 'outside.md'), join(demo.paths.logs, 'faults/flt_link.md'));
    await put(demo.paths.logs, 'x.md', 'not a fault file');
    const answer = await (await get('/api/studio/faults')).text();
    expect(answer).not.toContain(KEY);
    const rows = JSON.parse(answer).faults;
    expect(rows.map((f: { id: string }) => f.id)).toEqual(['flt_new', 'flt_old', 'flt_link', '../x']);
    expect(rows[0]).toMatchObject({ report: null, at: '2026-02-01', screen: 'SCR-001' });
    expect(rows[1].report).toHaveLength(6000);
    expect(rows[2].report).toBeNull();
    expect(rows[3].report).toBeNull();
    faults = Array.from({ length: 80 }, (_, i) => fault(`flt_${i}`, `2026-01-01T00:00:${i}`));
    expect((await (await get('/api/studio/faults')).json()).faults).toHaveLength(60);
  });
});

describe('the page and its guard', () => {
  it('serves the built page with the token, and its files, under its own policy', async () => {
    for (const path of ['/studio', '/studio/']) {
      const page = await get(path);
      expect(page.headers.get('content-security-policy')).toBe(STUDIO_CSP);
      expect(await page.text()).toMatch(/content="[\w-]{20,}"/);
    }
    for (const [path, type] of [['/studio/assets/index-Ab_1.js', 'javascript'], ['/studio/assets/editor.worker-x.js', 'javascript'], ['/studio/favicon.svg', 'image/svg+xml']] as const) {
      const file = await get(path);
      expect(file.status, path).toBe(200);
      expect(file.headers.get('content-type')).toContain(type);
      expect(file.headers.get('content-security-policy')).toBe(STUDIO_CSP);
      expect(file.headers.get('x-content-type-options')).toBe('nosniff');
    }
    for (const path of ['/studio/assets/out.js', '/studio/assets/..%2findex.html', '/studio/assets/%2e%2e%2f%2e%2e%2foutside.js', '/studio/assets/.stamp', '/studio/assets/none.js']) {
      expect(await raw(path, `127.0.0.1:${web.port}`), path).toBe(404);
    }
  });
  it('leaves the old page its own policy', async () => {
    expect((await get('/')).headers.get('content-security-policy')).toBe(SAFE_HEADERS['content-security-policy']);
    expect((await get('/api/studio/files')).headers.get('content-security-policy')).toBe(SAFE_HEADERS['content-security-policy']);
  });
  it('refuses a foreign Host and has no way to write', async () => {
    for (const path of ['/studio', '/api/studio/files', '/api/studio/file?path=a', '/api/studio/faults', '/studio/assets/index-Ab_1.js']) {
      expect(await raw(path, 'evil.example'), path).toBe(421);
    }
    await app();
    const token = /content="([\w-]{20,})"/.exec(await (await get('/studio')).text())![1]!;
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      for (const path of ['/api/studio/file?path=app/index.tsx', '/api/studio/files', '/studio']) {
        expect((await fetch(web.url + path, { method })).status, `${method} ${path}`).toBe(403);
        expect((await fetch(web.url + path, { method, headers: { origin: web.url, 'x-harness-token': token } })).status, `${method} ${path}`).toBe(404);
      }
    }
    expect((await (await fileOf('app/index.tsx')).json()).text).toBe('export default 1;\n');
  });
});
