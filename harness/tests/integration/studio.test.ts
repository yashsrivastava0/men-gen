/**
 * Studio in a real browser: the built page, the real page server with its guard and Studio's routes, and the reference
 * app (put together, exported and served as in reference-app.test.ts). Only the conductor is the pretend build of
 * scripts/demo-build.ts, so no book and no model is needed.
 * `STUDIO_SHOTS=<folder>` also writes a dark and a light screenshot there.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { findBrowser } from '../../src/core/index.ts';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { demoBuild } from '../../scripts/demo-build.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { prepareStudio } from '../../src/studio/build.ts';
import { mountStudio } from '../../src/studio/routes.ts';
import { createWeb, type WebServer } from '../../src/web/index.ts';
import { assemble, loadReferenceModel } from '../fixtures/reference-app/assemble.ts';

const LOCK = '/tmp/mobigen-heavy.lock';
const SECRET = 'studio-test-value-that-must-not-be-shown';
const SCREENS = 'frontend/screens';
let dir = '';
let live = '';
let appServer: ChildProcess | null = null;
let web: WebServer | null = null;
let browser: Browser | null = null;
let demo: Awaited<ReturnType<typeof demoBuild>>;
let page: Page;
let studioUrl = '';
const trouble: string[] = [];

/** One heavy step at a time on a shared machine: a Mac has `lockf`, Linux has `flock`. */
function exportWeb(): Promise<void> {
  const [locker, ...flags] = process.platform === 'darwin' ? ['lockf', '-k'] : ['flock', '-o'];
  return new Promise((done, refuse) => {
    const child = spawn(locker!, [...flags, LOCK, join(live, 'node_modules/.bin/expo'), 'export', '--platform', 'web', '--output-dir', '.out/web'], {
      cwd: live, env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', EXPO_PUBLIC_MDE_MODE: 'test' }, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let said = '';
    child.stdout.on('data', (piece) => { said += String(piece); });
    child.stderr.on('data', (piece) => { said += String(piece); });
    child.once('error', refuse);
    child.once('close', (code) => (code === 0 ? done() : refuse(new Error(`the web export ended with ${code}: ${said.slice(-3000)}`))));
  });
}

async function startApp(): Promise<string> {
  const server = spawn(join(live, 'node_modules/.bin/tsx'), ['runtime/server/main.ts'], {
    cwd: live, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, MDE_MODE: 'test', MDE_STORE: 'memory', MDE_PORT: '0', MDE_DATA: join(live, '.out/data'), MDE_WEB: join(live, '.out/web'), MDE_LOG: join(live, '.out/app.jsonl') },
  });
  appServer = server;
  let said = '';
  const port = await new Promise<string>((found, refuse) => {
    const read = (piece: unknown) => { said += String(piece); const line = said.match(/^READY (\d+)/m); if (line) found(line[1]!); };
    server.stdout!.on('data', read);
    server.stderr!.on('data', read);
    server.once('exit', () => refuse(new Error(`the app server ended: ${said.slice(-3000)}`)));
  });
  return `http://127.0.0.1:${port}`;
}

/** A page that keeps every error and every refusal by the content policy. */
async function open(scheme: 'dark' | 'light'): Promise<Page> {
  const next = await browser!.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: scheme, deviceScaleFactor: process.env['STUDIO_SHOTS'] ? 2 : 1 });
  await next.exposeFunction('refused', (what: string) => trouble.push(`policy: ${what}`));
  await next.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => void (window as unknown as { refused(w: string): void }).refused(`${e.violatedDirective} ${e.blockedURI}`)));
  // the app in the frame is another program: its own console is its own affair, Studio's is not
  next.on('console', (m) => { if (m.type() === 'error' && !m.location().url.startsWith(demo.snapshot.preview.url!)) trouble.push(`console: ${m.text()} (${m.location().url})`); });
  next.on('pageerror', (e) => trouble.push(`page: ${e.message}`));
  next.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(web!.url)) trouble.push(`${r.status()} ${r.url()}`); });
  await next.goto(studioUrl);
  return next;
}

const tree = (p: Page) => p.getByRole('tree');
const editor = (p: Page) => p.locator('.monaco-editor .view-lines').first();

/** The app may hold a hidden copy of a screen beside the one in front: only what is shown counts. */
const shownInApp = (p: Page, what: string) => p.frameLocator('iframe[title="The running app"]').locator(what).filter({ visible: true }).first();

/** Opens folders one by one until the file is there, then opens the file. */
async function openFile(p: Page, path: string): Promise<void> {
  const parts = path.split('/');
  for (const [i] of parts.entries()) {
    const item = tree(p).locator(`[role="treeitem"][data-path="${parts.slice(0, i + 1).join('/')}"]`);
    await item.waitFor();
    if (i < parts.length - 1) {
      if ((await item.getAttribute('aria-expanded')) !== 'true') await item.click();
    } else await item.click();
  }
}

beforeAll(async () => {
  dir = await realpath(await mkdtemp(join(tmpdir(), 'mde-studio-')));
  const model = await loadReferenceModel();
  const titles = Object.values(model.screens).map((s): [string, string] => [s.id, s.group]);
  demo = await demoBuild(dir, { titles });
  live = demo.paths.live;
  await assemble(live, createGenerators());
  await writeFile(join(live, '.env'), `API_KEY=${SECRET}\n`);
  await exportWeb();
  demo.snapshot.preview = { url: await startApp(), version: 'v1' };
  demo.snapshot.build.app_version = 'v1';
  demo.snapshot.build.name = 'Tool shelf (test build)';
  const dist = await prepareStudio();
  web = await createWeb({ ...demo, port: 0, mount: (app, { token }) => mountStudio(app, { paths: demo.paths, state: demo.state, token, dist }) });
  studioUrl = `${web.url.replace(/\/$/, '')}/studio`;
  browser = await chromium.launch({ executablePath: findBrowser(chromium.executablePath()) ?? chromium.executablePath() });
  page = await open('dark');
});

afterAll(async () => {
  await browser?.close();
  await web?.stop();
  if (appServer && appServer.exitCode === null) {
    const ended = new Promise((done) => appServer!.once('exit', done));
    appServer.kill('SIGTERM');
    await ended;
  }
  if (dir) await rm(dir, { recursive: true, force: true });
});

test('the tree lists the files of the app, and no secret one', async () => {
  await tree(page).getByRole('treeitem').first().waitFor();
  expect(await tree(page).innerText()).toContain('frontend');
  expect(await tree(page).innerText()).not.toContain('.env');
  const list = await page.evaluate(async () => (await (await fetch('/api/studio/files')).json()) as { files: { path: string }[] });
  expect(list.files.length).toBeGreaterThan(20);
  expect(list.files.filter((f) => /(^|\/)\.env|node_modules/.test(f.path))).toEqual([]);
});

test('opening a file shows its text in Monaco, and a change on disk appears and is marked', async () => {
  const model = await loadReferenceModel();
  const path = `${SCREENS}/${Object.keys(model.screens).sort()[0]}/Screen.tsx`;
  await openFile(page, path);
  await editor(page).waitFor();
  await expect.poll(async () => (await editor(page).innerText()).replace(/\u00a0/g, ' ')).toContain('import');
  const file = join(live, path);
  await writeFile(file, `// changed while Studio was open\n${await readFile(file, 'utf8')}`);
  await expect.poll(async () => (await editor(page).innerText()).replace(/\u00a0/g, ' '), { timeout: 30_000 }).toContain('changed while Studio was open');
});

test('the preview frame holds the running app', async () => {
  await shownInApp(page, '[data-testid]').waitFor({ timeout: 60_000 });
});

test('pointing at an element of the app fills the wish with it', async () => {
  await page.getByRole('button', { name: 'Point at something' }).click();
  const target = shownInApp(page, '[data-testid="SCR-001.go_in"]');
  const chip = page.getByText('About SCR-001.go_in on SCR-001');
  // the frame is told a moment after the click, so the tap is tried until it is taken
  await expect.poll(async () => {
    if (!(await chip.isVisible())) await target.click();
    return chip.isVisible();
  }, { timeout: 20_000 }).toBe(true);
  // and it leads to the file and the line that draw it (M9)
  const source = (await readFile(join(live, `${SCREENS}/SCR-001/Screen.tsx`), 'utf8')).split('\n');
  const line = source.findIndex((text) => text.includes('SCR-001.go_in') && text.includes('testID')) + 1;
  await page.getByText(`${SCREENS}/SCR-001/Screen.tsx, line ${line}`).waitFor();
  await expect.poll(async () => (await editor(page).innerText()).replace(/\u00a0/g, ' ')).toContain('SCR-001.go_in');
  await page.getByRole('button', { name: 'Do not point at this' }).click();
});

test('a question of the build is shown and its answer reaches the build', async () => {
  demo.snapshot.questions.push({ id: 'q_1', task: null, text: 'May a customer change an order after sending it?', options: ['Until 8 in the evening', 'Never'], answer: null, asked: new Date().toISOString(), answered: null });
  demo.emit('question.asked', {});
  const turn = page.getByRole('region', { name: 'Your turn' });
  await turn.getByRole('button', { name: /Until 8 in the evening/ }).click();
  await turn.waitFor({ state: 'detached' });
  expect(demo.acts.at(-1)).toMatchObject({ do: 'answer', question: 'q_1' });
});

test('dark and light load with no console error and nothing refused by the policy', async () => {
  const light = await open('light');
  await tree(light).getByRole('treeitem').first().waitFor();
  const shots = process.env['STUDIO_SHOTS'];
  if (shots) {
    await mkdir(shots, { recursive: true });
    const first = `${SCREENS}/${Object.keys((await loadReferenceModel()).screens).sort()[0]}/Screen.tsx`;
    await openFile(light, first);
    await editor(light).waitFor();
    for (const [name, shown] of [['dark', page], ['light', light]] as const) {
      await shownInApp(shown, '[data-testid]').waitFor({ timeout: 60_000 });
      await shown.waitForTimeout(1500); // the editor colours its text a moment after it shows it
      await shown.screenshot({ path: join(shots, `test-build-${name}.png`) });
    }
  }
  expect(await light.evaluate(() => document.documentElement.dataset['phase'])).toBe('day');
  await light.close();
  expect(trouble).toEqual([]);
});
