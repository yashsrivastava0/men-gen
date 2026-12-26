/** The app's own log lines, sent in small batches to POST /_log. Lines that cannot be sent go with the next send (design 3.2, safety nets). */
export type Line = Record<string, unknown>;
const SECRET = /(token|password|secret|otp|pin$|code_typed|sign_in_code|link_key|jwt)/i;
export function blank(v: unknown, depth = 0): unknown {
  if (depth > 5 || v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map((x) => blank(x, depth + 1));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, SECRET.test(k) ? '***' : blank(x, depth + 1)]));
}
export function createLog(ports: { now(): string; send(lines: Line[]): Promise<boolean>; later(fn: () => void): void; most?: number }) {
  const most = ports.most ?? 500;
  let waiting: Line[] = [];
  let planned = false;
  let sending = false;
  const flush = async (): Promise<void> => {
    planned = false;
    if (sending || waiting.length === 0) return;
    sending = true;
    const batch = waiting.slice(0, 100);
    const sent = await ports.send(batch).catch(() => false);
    sending = false;
    if (!sent) return; // kept; they go with the next send
    waiting = waiting.slice(batch.length);
    if (waiting.length > 0) return flush();
  };
  const write = (line: Line) => {
    waiting.push({ at: ports.now(), ...(blank(line) as Line) });
    if (waiting.length > most) waiting = waiting.slice(-most);
    if (!planned) { planned = true; ports.later(() => { void flush(); }); }
  };
  return {
    write, flush,
    waiting: () => waiting.length,
    info: (text: string, more: Line = {}) => write({ level: 'info', text, ...more }),
    error: (text: string, error?: unknown, more: Line = {}) =>
      write({ level: 'error', text, error: error instanceof Error ? error.message : error === undefined ? undefined : String(error), stack: error instanceof Error ? error.stack : undefined, ...more }),
  };
}
export type Log = ReturnType<typeof createLog>;
