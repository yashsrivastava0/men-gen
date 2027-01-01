/**
 * The reference app from end to end, with no model: put together, types, web export, app server, its own browser tests
 * (design 3.4). It proves the template, the generators and the runtime against each other.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { chromium } from 'playwright';
import { findBrowser } from '../../src/core/index.ts';
import { createGenerators } from '../../src/generators/index.ts';
import { assemble } from '../fixtures/reference-app/assemble.ts';

const LOCK = '/tmp/mobigen-heavy.lock';
let app = '';
let server: ChildProcess | null = null;
let address = '';
let said = '';

function run(command: string, args: string[], env: Record<string, string> = {}): Promise<{ code: number | null; text: string }> {
  return new Promise((done, refuse) => {
    const child = spawn(command, args, { cwd: app, env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1', ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    child.stdout.on('data', (piece) => { text += String(piece); });
    child.stderr.on('data', (piece) => { text += String(piece); });
    child.once('error', refuse);
    child.once('close', (code) => done({ code, text: text.slice(-8000) }));
  });
}
const bin = (name: string) => join(app, 'node_modules/.bin', name);
/** One heavy step at a time on a shared machine: a Mac has `lockf`, Linux has `flock`. */
const heavy = (command: string, args: string[], env: Record<string, string> = {}) =>
  process.platform === 'darwin' ? run('lockf', ['-k', LOCK, command, ...args], env) : run('flock', ['-o', LOCK, command, ...args], env);

beforeAll(async () => {
  app = join(await realpath(await mkdtemp(join(tmpdir(), 'reference-app-'))), 'app');
  const made = await assemble(app, createGenerators());
  expect(made.seeded.filter((path) => /^(frontend|shared\/calls|shared\/rules)\//.test(path)), 'stubs the hand-written half forgot').toEqual([]);
});

afterAll(async () => {
  if (server && server.exitCode === null) {
    const ended = new Promise((done) => server!.once('exit', done));
    server.kill('SIGTERM');
    await ended;
  }
  if (app) await rm(join(app, '..'), { recursive: true, force: true });
});

test('what code writes and what is written by hand fit: no type error', async () => {
  const { code, text } = await run(bin('tsc'), ['--noEmit']);
  expect(text).toBe('');
  expect(code).toBe(0);
});

test('the web export is made', async () => {
  const { code, text } = await heavy(bin('expo'), ['export', '--platform', 'web', '--output-dir', '.out/web'], { EXPO_PUBLIC_MDE_MODE: 'test' });
  expect(code, text).toBe(0);
  expect(existsSync(join(app, '.out/web/index.html'))).toBe(true);
});

test('the app server starts and says that it is well', async () => {
  server = spawn(bin('tsx'), ['runtime/server/main.ts'], {
    cwd: app, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, MDE_MODE: 'test', MDE_STORE: 'memory', MDE_PORT: '0', MDE_DATA: join(app, '.out/data'), MDE_WEB: join(app, '.out/web'), MDE_LOG: join(app, '.out/app.jsonl') },
  });
  const port = await new Promise<string>((found, refuse) => {
    const read = (piece: unknown) => { said += String(piece); const line = said.match(/^READY (\d+)/m); if (line) found(line[1]!); };
    server!.stdout!.on('data', read);
    server!.stderr!.on('data', read);
    server!.once('exit', () => refuse(new Error(`the app server ended: ${said.slice(-3000)}`)));
  });
  address = `http://127.0.0.1:${port}`;
  expect(await (await fetch(`${address}/_health`)).json()).toMatchObject({ ok: true });
}, 60_000);

test('its calls keep their rules without a browser', async () => {
  const { code, text } = await run(bin('vitest'), ['run', 'tests/calls']);
  expect(code, text).toBe(0);
});

test('its browser tests pass', async () => {
  expect(address, 'no app server, so the browser tests did not run').not.toBe('');
  const { code, text } = await heavy(bin('playwright'), ['test'], { MDE_CHROMIUM: findBrowser(chromium.executablePath()) ?? '', MDE_URL: address });
  expect(code, text).toBe(0);
  const report = JSON.parse(await readFile(join(app, '.out/tests/report.json'), 'utf8')) as { stats: { expected: number; skipped: number; unexpected: number } };
  expect(report.stats).toMatchObject({ skipped: 0, unexpected: 0 });
  expect(report.stats.expected).toBeGreaterThanOrEqual(14);
});
