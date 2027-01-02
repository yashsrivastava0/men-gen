/**
 * The web layer: one page, live events and the actions of the user (design 8.1).
 * Listens on 127.0.0.1 only. `createWeb` starts it; `port: 0` takes a free port.
 */
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import type { ServerType } from '@hono/node-server';
import { Hono } from 'hono';
import type { AppModelStore, BuildPaths, CheckService, Conductor, HarnessConfig, IntakeReport, Processes, StateStore } from '../contracts/index.ts';
import { HarnessError, messageOf, newId, readJson, redactDeep } from '../core/index.ts';
import { createActions } from './actions.ts';
import { checklistRows } from './book-lines.ts';
import { versionDiff } from './diff.ts';
import { eventStream } from './events.ts';
import { checkHost, checkWrite, newToken, SAFE_HEADERS } from './guard.ts';
import { readLogs } from './logs.ts';
import { createLookActions, lookOf } from './looks.ts';
import { elementFile } from './element.ts';
import { createPagePhone, type PagePhone } from './phone.ts';
import { honestReport } from './report.ts';
import { screenDetail } from './screen.ts';
import { readShot, shotUrl } from './shots.ts';

export { coverage, honestReport, reportText } from './report.ts';
export type { HonestReport } from './report.ts';
export { bookReport, checklistRows } from './book-lines.ts';
export type { BookReport, ChecklistRow } from './book-lines.ts';
export type { PagePhone } from './phone.ts';

export interface WebDeps {
  paths: BuildPaths;
  config: HarnessConfig;
  state: StateStore;
  conductor: Conductor;
  /** only for the comparison of two versions; without it that one view says it did not run */
  processes?: Pick<Processes, 'run'>;
  /** both together list the book's lines in the report; without them the report says they were not counted */
  checks?: Pick<CheckService, 'checklist'>;
  models?: Pick<AppModelStore, 'load'>;
  /** the phone service; without it the phone panel says it is not connected */
  phone?: PagePhone;
  /** adds further read-only pages (Studio) behind the same guard */
  mount?: (app: Hono, o: { token: string }) => void;
  port: number;
}
export interface WebServer { url: string; port: number; stop(): Promise<void> }

const UI = join(import.meta.dirname, 'ui');
const UI_TYPES: Record<string, string> = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml' };
const BODY_MAX = 64_000;

export async function createWeb(deps: WebDeps): Promise<WebServer> {
  const { state, conductor, config, paths } = deps;
  const token = newToken();
  const boot = newId('bld');
  const phone = createPagePhone({ paths, phone: deps.phone, models: deps.models, previewUrl: () => conductor.snapshot().preview.url });
  const looks = createLookActions({ paths, state, conductor });
  const act = createActions(conductor, (error) => state.log({ kind: 'error', result: 'fail', where: 'web', message: messageOf(error) }), (a) => (
    a.do === 'phone' ? phone.set(a.on) : a.do === 'phone-test' ? phone.run(a.platform) : looks(a.do, a.change)));
  const app = new Hono();
  let port = deps.port;
  let intake: IntakeReport | null = null;
  let groups: Record<string, { name?: string }> = {}; // the tiles carry group IDs, people read names

  const envelope = () => {
    const snapshot = conductor.snapshot();
    const seq = snapshot.last_seq;
    return redactDeep({
      boot, seq, practice: !config.live, intake, chat: state.chat(),
      snapshot: {
        ...snapshot,
        tiles: snapshot.tiles.map((tile) => ({ ...tile, group: groups[tile.group]?.name || tile.group, shot: shotUrl(tile.shot) })),
        changes: snapshot.changes.map((c) => ({ ...c, look: lookOf({ paths, state }, c, { version: snapshot.build.app_version, changes: snapshot.changes }) })),
      },
    });
  };

  app.use('*', async (c, next) => {
    for (const [name, value] of Object.entries(SAFE_HEADERS)) c.header(name, value);
    if (c.req.method === 'GET' && c.req.path === '/' && c.req.header('host') === `localhost:${port}`) return c.redirect(`http://127.0.0.1:${port}/`);
    const foreign = checkHost(c.req.header('host'), port);
    if (foreign) return c.json({ ok: false, say: foreign.say }, foreign.status);
    if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
      const refused = checkWrite({ origin: c.req.header('origin') ?? '', token: c.req.header('x-harness-token') ?? '' }, port, token);
      if (refused) return c.json({ ok: false, say: refused.say }, refused.status);
    }
    await next();
  });

  app.get('/', async (c) => c.html((await readFile(join(UI, 'index.html'), 'utf8')).replace('__TOKEN__', token)));
  app.get('/ui/:file', async (c) => {
    const file = c.req.param('file');
    const kind = UI_TYPES[file.split('.').at(-1) ?? ''];
    if (!/^[a-z-]+\.(js|css|svg)$/.test(file) || !kind) return c.notFound();
    const text = await readFile(join(UI, file), 'utf8').catch(() => null);
    return text === null ? c.notFound() : c.body(text, 200, { 'content-type': kind });
  });
  app.get('/api/snapshot', async (c) => {
    intake = await readJson<IntakeReport>(join(paths.state, 'intake-report.json')).catch(() => null);
    groups = (await readJson<{ groups?: typeof groups }>(join(paths.live, 'shared/model/app.json')).catch(() => null))?.groups ?? {};
    return c.json(envelope());
  });
  app.get('/api/events', (c) => {
    const from = Number(c.req.header('last-event-id') ?? c.req.query('from') ?? 0);
    if (!Number.isSafeInteger(from) || from < 0) return c.json({ ok: false, say: 'from is a whole number.' }, 400);
    return c.body(eventStream({ state, from, boot, snapshot: envelope }), 200, { 'content-type': 'text/event-stream; charset=utf-8', 'x-accel-buffering': 'no' });
  });
  app.post('/api/act', async (c) => {
    const text = await c.req.text();
    if (text.length > BODY_MAX) return c.json({ ok: false, say: 'This is too long.' }, 400);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return c.json({ ok: false, say: 'This action is not JSON.' }, 400);
    }
    const { status, answer } = await act(body);
    return c.json(answer, status);
  });
  app.get('/api/screen/:id', async (c) => {
    const detail = await screenDetail({ paths, state, conductor }, c.req.param('id'));
    return detail ? c.json(detail) : c.json({ ok: false, say: 'There is no such screen.' }, 404);
  });
  app.get('/api/shot/:screen/:file', async (c) => {
    const shot = await readShot(paths.shots, c.req.param('screen'), c.req.param('file'));
    return shot ? c.body(shot.bytes, 200, { 'content-type': shot.type }) : c.notFound();
  });
  app.get('/api/element', async (c) => c.json(await elementFile(paths.live, c.req.query('screen') ?? '', c.req.query('element') ?? '')));
  app.get('/api/report', async (c) => c.json(honestReport({ conductor, state, config, ...await checklistRows({ paths, checks: deps.checks, models: deps.models }) })));
  app.get('/api/phone', (c) => c.json(phone.status()));
  app.get('/api/phone/qr/:file', (c) => {
    const name = /^(web|app)\.svg$/.exec(c.req.param('file'))?.[1];
    const svg = name ? phone.picture(name as 'web' | 'app') : null;
    return svg ? c.body(svg, 200, { 'content-type': 'image/svg+xml' }) : c.notFound();
  });
  app.get('/api/logs', async (c) => {
    const q = c.req.query();
    const lines = Math.min(500, Math.max(1, Math.trunc(Number(q.lines ?? 200)) || 200));
    const pick = (name: string) => (q[name] ? { [name]: q[name] } : {});
    return c.json({ rows: await readLogs(paths, { source: q.source === 'app' ? 'app' : 'build', lines, ...pick('kind'), ...pick('result'), ...pick('screen'), ...pick('task'), ...pick('contains') }) });
  });
  app.get('/api/diff/:version', async (c) => {
    if (!deps.processes) return c.json({ ok: false, say: 'The comparison did not run: this harness was started without it.' });
    return c.json(await versionDiff({ paths, state, processes: deps.processes }, c.req.param('version')));
  });
  deps.mount?.(app, { token });
  app.notFound((c) => c.json({ ok: false, say: 'Not found.' }, 404));
  app.onError((error, c) => {
    state.log({ kind: 'error', result: 'fail', where: 'web', message: String(error) });
    return c.json({ ok: false, say: 'The page had a fault; your build is not touched. Load the page again. The log at the bottom says what happened.' }, 500);
  });

  const server = await new Promise<ServerType>((resolve, reject) => {
    const started: ServerType = serve({ fetch: app.fetch, hostname: '127.0.0.1', port: deps.port }, () => resolve(started));
    started.once('error', (error: NodeJS.ErrnoException) => reject(error.code === 'EADDRINUSE'
      ? new HarnessError('port_in_use', `Port ${deps.port} is in use. Choose another with --port.`) : error));
  });
  port = (server.address() as AddressInfo).port;
  return {
    url: `http://127.0.0.1:${port}`,
    port,
    stop: async () => {
      await phone.stop();
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
        if ('closeAllConnections' in server) server.closeAllConnections();
      });
    },
  };
}
