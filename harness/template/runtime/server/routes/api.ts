/** /api: one route for each call of the book. Path, query and body come together as the call's values. */
import type { Context } from 'hono';
import { type CallSpec, HEADERS } from '../../contract';
import type { Server } from '../app';
import { newId } from '../ids';
import { MAX_BYTES } from '../services/files';
import type { Row } from '../store/contract';
import { runCall } from '../wrapper';

const clean = (v: string | undefined): string => (v && /^[\w.:@/-]{1,120}$/.test(v) ? v : '');

export function apiRoutes(s: Server): void {
  // fixed words before {values}: /tasks/late must win over /tasks/{task_id}
  const weight = (p: string) => p.split('/').map((x) => (x.startsWith('{') ? '1' : '0')).join('');
  const specs = Object.values(s.generated.calls).sort((a, b) => (weight(a.path) < weight(b.path) ? -1 : 1));
  for (const spec of specs) s.hono.on(spec.method, `/api${spec.path.replace(/\{(\w+)\}/g, ':$1')}`, (c) => answer(s, spec, c));
  s.hono.all('/api/*', (c) => c.json({ ok: false, code: 'not_found', value: null, requestId: newId('req'), now: s.clock.now(), data: '' }, 404));
}

async function answer(s: Server, spec: CallSpec, c: Context): Promise<Response> {
  const h = (name: string) => clean(c.req.header(name));
  const info = { req: h(HEADERS.request) || newId('req'), tap: h(HEADERS.tap), screen: h(HEADERS.screen), element: h(HEADERS.element) };
  const by = h(HEADERS.by), files: Row[] = [];
  const taken = await valuesOf(s, c, files);
  if (!taken) return c.json({ ok: false, code: 'not_valid', value: { field: '', fields: [], why: 'the body is not JSON, or too large' }, requestId: info.req, now: s.clock.now(), data: '' }, 422);
  const r = await runCall(s, { spec, values: { ...taken, ...c.req.param() }, user: h(HEADERS.user), phone: h(HEADERS.phone), by: by === 'refresh' || by === 'runtime' ? by : 'press', info, files, fromText: true });
  // a lost answer is a reply without our envelope: after a broken connection a browser might send again by itself
  if (r.lost) return c.text('the answer was lost', 502);
  return c.json(r.envelope, r.status as 200);
}

async function valuesOf(s: Server, c: Context, files: Row[]): Promise<Record<string, unknown> | null> {
  const out: Record<string, unknown> = {};
  for (const [name, list] of Object.entries(c.req.queries())) out[name] = list && list.length > 1 ? list : list?.[0];
  if (c.req.method === 'GET') return out;
  if (Number(c.req.header('content-length') ?? 0) > MAX_BYTES * 1.4) return null;
  const type = c.req.header('content-type') ?? '';
  try {
    if (type.startsWith('multipart/')) Object.assign(out, await c.req.parseBody());
    else { const text = await c.req.text(); if (text) { const body: unknown = JSON.parse(text); if (!body || typeof body !== 'object' || Array.isArray(body)) return null; Object.assign(out, body); } }
  } catch { return null; }
  for (const [name, value] of Object.entries(out)) {
    if (!Array.isArray(value)) out[name] = await kept(s, value, files);
    else { const each: unknown[] = []; for (const one of value) each.push(await kept(s, one, files)); out[name] = each; }
  }
  return out;
}

/** A sent file (multipart, or a `data:` address) is stored and becomes its ID; everything else stays as it is. */
async function kept(s: Server, value: unknown, files: Row[]): Promise<unknown> {
  const data = typeof value === 'string' ? /^data:([\w/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(value) : null;
  if (!(value instanceof File) && !data) return value;
  const row = value instanceof File ? await s.files.take(new Uint8Array(await value.arrayBuffer()), value.type) : await s.files.take(Buffer.from(data![2]!, 'base64'), data![1]!);
  if (row) files.push(row);
  return row?.id ?? null; // null: the schema answers not_valid and names the field
}
