/** /debug: one plain page for finding a fault (design 8.7). This computer only, never in production. */
import type { Server } from '../app';
import { blank } from '../log';
import { onlyLocal } from './local';

const safe = (v: unknown): string => (typeof v === 'string' ? v : JSON.stringify(v) ?? '').replace(/[&<>"']/g, (x) => `&#${x.charCodeAt(0)};`);
const grid = (rows: Record<string, unknown>[]): string => {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  return rows.length ? `<table><tr>${names.map((n) => `<th>${safe(n)}</th>`).join('')}</tr>${rows.map((r) => `<tr>${names.map((n) => `<td>${safe(r[n] ?? '')}</td>`).join('')}</tr>`).join('')}</table>` : '<p>none</p>';
};

export function debugRoutes(s: Server): void {
  s.hono.use('/debug', onlyLocal);
  s.hono.get('/debug', async (c) => {
    const screen = c.req.query('screen') ?? '', req = c.req.query('req') ?? '';
    const fits = (r: Record<string, unknown>) => (!screen || r.screen === screen) && (!req || r.req === req);
    const dump = await s.store.dump(), meta = dump._meta?.[0];
    const parts: Record<string, Record<string, unknown>[]> = {
      versions: [{ app: s.generated.app.name, version: s.version, shape: s.generated.shapeVersion, store: s.store.kind, data: meta?.data ?? '' }],
      clock: [{ now: s.clock.now(), held: s.clock.held(), offset_ms: Math.round(s.clock.offset()) }],
      'forced failures': s.faults.list(),
      'log lines': s.log.last().filter(fits).slice(-100).reverse(),
      activity: (dump._activity ?? []).filter(fits).slice(-100).reverse(),
      'row counts': Object.entries(dump).map(([table, rows]) => ({ table, rows: rows.length })),
      users: await s.store.read((tx) => s.people.all(tx)),
    };
    return c.html(`<!doctype html><meta charset="utf-8"><title>debug</title><style>body{font:14px system-ui;margin:24px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:2px 6px;text-align:left;max-width:420px;overflow-wrap:anywhere}</style>
<form>screen <input name="screen" value="${safe(screen)}"> req <input name="req" value="${safe(req)}"> <button>Filter</button></form>
<button onclick="navigator.clipboard.writeText(document.getElementById('bundle').textContent)">Copy a fault bundle</button><pre id="bundle" hidden>${safe(JSON.stringify(blank(parts), null, 2))}</pre>
${Object.entries(parts).map(([name, rows]) => `<h2>${name}</h2>${grid(rows)}`).join('')}`);
  });
}
