/**
 * Studio's routes on the page server: the built page under /studio and three read-only answers under /api/studio.
 * The page server's own guard (exact Host; Origin and token on writes) is in front of them. No route writes.
 */
import { readFile, realpath } from 'node:fs/promises';
import { join, sep } from 'node:path';
import type { Context, Hono } from 'hono';
import type { BuildPaths, StateStore } from '../contracts/index.ts';
import { studioFaults } from './faults.ts';
import { listLive, readLive } from './files.ts';

export interface StudioDeps {
  paths: Pick<BuildPaths, 'live' | 'logs'>;
  state: Pick<StateStore, 'faults'>;
  /** the page token of the web layer */
  token: string;
  /** the built page, from `prepareStudio` */
  dist: string;
}

/** Studio's own policy: Monaco adds styles and starts workers. Everything still comes from this server only. */
export const STUDIO_CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; "
  + "worker-src 'self'; connect-src 'self'; frame-src http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const TYPES: Record<string, string> = {
  js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', woff2: 'font/woff2',
  ttf: 'font/ttf', json: 'application/json; charset=utf-8',
};
const ASSET = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,200}\.(js|css|svg|woff2|ttf|json)$/;

/** A file of the built page; null when it is not there or leads out of it. */
async function built(dist: string, ...parts: string[]): Promise<Uint8Array<ArrayBuffer> | null> {
  try {
    const [root, real] = await Promise.all([realpath(dist), realpath(join(dist, ...parts))]);
    return real.startsWith(root + sep) ? new Uint8Array(await readFile(real)) : null;
  } catch {
    return null;
  }
}

export function mountStudio(app: Hono, deps: StudioDeps): void {
  const page = async (c: Context) => {
    c.header('content-security-policy', STUDIO_CSP);
    const bytes = await built(deps.dist, 'index.html');
    if (!bytes) return c.json({ ok: false, say: 'Studio is not built. Stop the harness and start studio again.' }, 503);
    return c.html(new TextDecoder().decode(bytes).replaceAll('__TOKEN__', deps.token));
  };
  const asset = async (c: Context, name: string, ...folder: string[]) => {
    c.header('content-security-policy', STUDIO_CSP); // a worker takes its policy from its own script's answer
    const kind = TYPES[name.split('.').at(-1) ?? ''];
    const bytes = kind && ASSET.test(name) && !name.includes('..') ? await built(deps.dist, ...folder, name) : null;
    return bytes ? c.body(bytes, 200, { 'content-type': kind! }) : c.notFound();
  };

  app.get('/studio', page);
  app.get('/studio/', page);
  app.get('/studio/assets/:file', (c) => asset(c, c.req.param('file'), 'assets'));
  app.get('/studio/favicon.svg', (c) => asset(c, 'favicon.svg'));

  app.get('/api/studio/files', async (c) => c.json(await listLive(deps.paths.live)));
  app.get('/api/studio/file', async (c) => {
    const read = await readLive(deps.paths.live, c.req.query('path') ?? '');
    return read.ok ? c.json(read.file) : c.json({ ok: false, say: read.say }, read.status);
  });
  app.get('/api/studio/faults', async (c) => c.json(await studioFaults(deps.state.faults(), deps.paths.logs)));
}
