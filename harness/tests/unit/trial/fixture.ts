/** A tiny app folder: fake `expo` and `tsx`, a plain node server, and one page with window.__mde. Real files, real processes, real browser. */
import { spawn } from 'node:child_process';
import { chmod, mkdir, mkdtemp, realpath, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { AppModel, Processes, RunOptions, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, systemClock } from '../../../src/core/index.ts';
import { createProcesses } from '../../../src/workspace/processes.ts';
import { createTrials } from '../../../src/trial/index.ts';

const PAGE = `<!doctype html><html lang="en"><body style="margin:0;font:16px sans-serif;background:#fff;color:#111"><div id="root"></div><script>
const at = { screen: '', route: '', values: {} };
const root = document.getElementById('root');
const views = {
  home: () => '<div data-testid="SCR-001"><h1 data-testid="SCR-001.title">Hello</h1><p data-testid="SCR-001.late"></p><button data-testid="SCR-001.add" style="width:120px;height:48px">Add</button><button data-testid="SCR-001.dead" style="width:120px;height:48px">Dead</button><button data-testid="SCR-001.tiny" style="width:20px;height:20px;padding:0">x</button><ul><li data-testid="SCR-001.row">A row</li></ul><p data-testid="SCR-001.narrow" style="width:40px;overflow-wrap:anywhere">Is it Collected</p><p data-testid="SCR-001.count">0</p><p data-testid="SCR-001.pale" style="color:#ddd">pale</p></div>',
  task: () => '<div data-testid="SCR-002"><p data-testid="SCR-002.id">' + at.values.task_id + '</p></div>',
  noisy: () => { console.error('boom at start'); return '<div data-testid="SCR-003">noisy</div>'; },
  blank: () => '',
  circle: () => { for (let i = 0; i < 30; i++) history.replaceState({}, '', '/c' + i); return '<div data-testid="SCR-005">round</div>'; },
};
const ids = { home: 'SCR-001', task: 'SCR-002', noisy: 'SCR-003', blank: 'SCR-004', circle: 'SCR-005' };
function go(route, values) { at.route = route; at.values = values || {}; at.screen = ids[route]; root.innerHTML = views[route](); }
let n = 0;
document.addEventListener('click', async (e) => { if (e.target.dataset.testid === 'SCR-001.add') { n += 1; document.querySelector('[data-testid="SCR-001.count"]').textContent = n; await fetch('/hit'); } });
window.__mde = { ready: true, load: async () => { n = 0; }, idle: async () => { await new Promise((r) => setTimeout(r, 50)); return { idle: true, waitingFor: [] }; }, screen: () => ({ ...at }), go, signInAs: async () => {}, look: () => {},
  clock: { set() {}, hold() {}, release() {}, async advance(ms) { const late = document.querySelector('[data-testid="SCR-001.late"]'); if (late && ms > 300) late.textContent = 'Getting the list'; } } };
go('home');
</script></body></html>`;

const SERVER = `const http = require('node:http'); const fs = require('node:fs'); const path = require('node:path');
const calls = [];
if (process.env.FAKE_BAD || fs.existsSync('bad-server')) { console.error('Error: no such table'); process.exit(3); }
const s = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); const json = (v) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(v)); };
  if (u.pathname === '/_health') return json({ ok: true });
  if (u.pathname === '/__demo/users') return json([{ id: 'user-1', role: 'Parent' }]);
  if (u.pathname === '/__test/data') return json([{ id: 'task-9' }]);
  if (u.pathname === '/__test/load') return json({ ok: true });
  if (u.pathname === '/__test/calls') return json(calls);
  if (u.pathname === '/hit') { calls.push({ call: 'addTask', values: { a: 1 }, result: 'ok', by: 'press' }); return json({}); }
  if (u.pathname === '/die') { r.end(); return setTimeout(() => process.exit(1), 10); }
  r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync(path.join(process.env.MDE_WEB, 'index.html'))); });
s.listen(Number(process.env.MDE_PORT), '127.0.0.1', () => { console.log('mode ' + process.env.MDE_MODE); console.log('READY ' + s.address().port); });
process.on('SIGTERM', () => process.exit(0));`;

const EXPO = `#!/usr/bin/env node
const fs = require('node:fs');
fs.appendFileSync('.out/expo-runs', 'x');
const cache = process.env.MDE_METRO_CACHE; // what the bundler found there, then one plain entry and one list of screens
if (cache) { fs.writeFileSync('.out/cache-seen', fs.readdirSync(cache).join(' ')); fs.writeFileSync(cache + '/plain', '{"output":1}'); fs.writeFileSync(cache + '/routes', '{"data":{"contextParams":{}}}'); }
if (process.env.CI && process.env.CI !== 'false') { console.error('CI must not be set'); process.exit(9); }
const bad = fs.existsSync('bad.txt') && fs.readFileSync('bad.txt', 'utf8');
if (bad) { console.error(bad.split('<APP>').join(process.cwd())); process.exit(1); }
fs.mkdirSync('.out/web', { recursive: true }); fs.copyFileSync('page.html', '.out/web/index.html');`;

/** Enough of the port for these tests; the real one is src/workspace. */
export const testProcesses: Processes = {
  run: (cmd, o) => new Promise((done) => {
    const from = performance.now();
    const child = spawn(cmd[0]!, cmd.slice(1), { cwd: o.cwd, env: envOf(o), stdio: ['ignore', 'pipe', 'pipe'] });
    let [stdout, stderr] = ['', ''];
    child.stdout.on('data', (d: Buffer) => (stdout += d.toString()));
    child.stderr.on('data', (d: Buffer) => (stderr += d.toString()));
    child.on('close', (code) => done({ code, stdout, stderr, timedOut: false, ms: performance.now() - from }));
  }),
  start: async (name, cmd, o) => {
    const child = spawn(cmd[0]!, cmd.slice(1), { cwd: o.cwd, env: envOf(o), stdio: ['pipe', 'pipe', 'pipe'] });
    child.stdin.end(o.stdin ?? '');
    const listeners: ((l: string) => void)[] = [];
    let all = '';
    const take = (d: Buffer) => { all += d.toString(); for (const l of d.toString().split('\n').filter(Boolean)) listeners.forEach((fn) => fn(l)); };
    child.stdout.on('data', take);
    child.stderr.on('data', take);
    const exited = new Promise<number | null>((r) => child.on('close', r));
    return { pid: child.pid ?? 0, name, onLine: (fn) => void listeners.push(fn), output: () => all, stop: async () => { child.kill('SIGTERM'); await exited; }, exited };
  },
  killAll: async () => undefined,
  killLeftovers: async () => undefined,
};
const envOf = (o: RunOptions) => ({ PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', ...o.env });

async function put(path: string, text: string, run = false): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
  if (run) await chmod(path, 0o755);
}

export async function fixture(typed = '', real = process.env['REAL_PROCESSES'] === '1') {
  const base = await realpath(await mkdtemp(join(tmpdir(), 'trial-')));
  const paths = buildPaths(base, 'demo');
  const app = join(paths.work, 'tsk_1');
  await put(join(app, 'page.html'), PAGE);
  await put(join(app, '.out', 'expo-runs'), '');
  await put(join(app, 'runtime/server/main.ts'), SERVER);
  await put(join(app, 'node_modules/.bin/expo'), EXPO, true);
  await put(join(app, 'node_modules/.bin/tsx'), `#!/bin/sh\ncp "$1" "$MDE_DATA/main.cjs" && exec node "$MDE_DATA/main.cjs"\n`, true);
  await symlink(join(HARNESS_ROOT, 'node_modules/playwright'), join(app, 'node_modules/playwright'));
  const events: unknown[] = [];
  const faults: { check: string }[] = [];
  const logged: Record<string, unknown>[] = [];
  const trials = createTrials({
    paths, processes: real ? createProcesses(paths, { openWhereNoBox: true }) : testProcesses, clock: systemClock, workspace: { linkLibraries: async () => undefined }, checks: { typedSpec: () => typed }, isStub: (source) => source.includes('isStub = true'),
    config: { settings: { trials: { max: 1 }, tests: { reruns: 2 }, pictures: { max_side_px: 700 } } } as never,
    state: { emit: (type, data) => void events.push({ type, data }), log: (row) => void logged.push(row as never), build: () => ({ app_version: 'v1' }) as never, saveFault: async (f) => void faults.push(f) },
  });
  const screen = (id: string, name: string, needs: unknown[] = []) => [id, { id, name, needs, who: [], sign_in: 'needed' }];
  const model = {
    app: { languages: ['en'] }, roles: {}, removed: [], things: { Task: {} }, demo: { rows: [] }, journeys: {},
    calls: { showTask: { in: { task_id: { ref: 'Task.id' } } } },
    screens: Object.fromEntries([screen('SCR-001', 'home'), screen('SCR-002', 'task', [{ name: 'task_id' }]), screen('SCR-003', 'noisy'), screen('SCR-004', 'blank'), screen('SCR-005', 'circle')]),
  } as unknown as AppModel;
  const task = { id: 'tsk_1', copy: app, screen: 'SCR-001', screens: [], kind: 'screen', brief: {} } as unknown as TaskRecord;
  return { trials, paths, app, model, task, events, faults, logged, tests: join(paths.live, 'tests'), put };
}
