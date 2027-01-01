/** Health, the app's log lines, pictures and the web export. */
import { existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { sourceStack } from '../../source-map';
import type { Server } from '../app';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.map': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.caf': 'audio/x-caf', '.aif': 'audio/aiff', '.aiff': 'audio/aiff', '.ogg': 'audio/ogg',
};

export function baseRoutes(s: Server): void {
  s.hono.get('/_health', async (c) => {
    const meta = await s.store.read((tx) => tx.get('_meta', 'meta'));
    return c.json({ ok: true, app: s.generated.app.name, version: s.version, shape: s.generated.shapeVersion, store: s.store.kind, data: String(meta?.data ?? '') });
  });
  s.hono.post('/_log', async (c) => {
    const text = await c.req.text();
    if (text.length > 1_000_000) return c.json({ ok: false }, 413);
    let lines: unknown;
    try { lines = JSON.parse(text); } catch { return c.json({ ok: false }, 422); }
    const list = Array.isArray(lines) ? lines : (lines as { lines?: unknown } | null)?.lines; // the app sends { lines: [...] }
    for (const line of (Array.isArray(list) ? list : [lines]).slice(0, 200)) {
      if (!line || typeof line !== 'object') continue;
      const { level, ...fields } = line as Record<string, unknown>;
      // an app error names positions in the bundle: whoever reads the log gets the app's own file and line
      const at = typeof fields.stack === 'string' && s.options.web ? sourceStack(fields.stack, s.options.web) : null;
      if (at?.file) Object.assign(fields, { stack: at.stack, file: at.file, line: at.line });
      s.log.line(level === 'error' || level === 'warn' ? level : 'info', { ...fields, source: 'app' });
    }
    return c.json({ ok: true });
  });
  s.hono.get('/files/:id', async (c) => {
    const id = c.req.param('id'), row = await s.store.read((tx) => tx.get('_files', id)), file = await s.files.read(id, row);
    return file ? c.body(file.bytes, 200, { 'content-type': file.type, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=3600' }) : c.notFound();
  });
}

export function webRoutes(s: Server): void {
  const root = s.options.web;
  s.hono.get('*', async (c) => {
    if (!root || /^\/(__test|__demo|debug|files)(\/|$)/.test(c.req.path)) return c.notFound();
    let path: string;
    try { path = normalize(join(root, decodeURIComponent(c.req.path))); } catch { return c.notFound(); }
    const isFile = (p: string) => existsSync(p) && statSync(p).isFile();
    const inside = path === normalize(root) || path.startsWith(normalize(root).replace(/[/\\]$/, '') + sep);
    const found = inside ? [path, `${path}.html`, join(path, 'index.html')].find(isFile) : undefined;
    if (!found && extname(path) && extname(path) !== '.html') return c.notFound(); // a missing script is not a page
    const file = found ?? join(root, 'index.html');
    if (!isFile(file)) return c.notFound();
    return c.body(new Uint8Array(await readFile(file)), 200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  });
}
