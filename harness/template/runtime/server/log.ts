/** Structured lines (design 8.7): pino to a file or stdout, IDs carried by AsyncLocalStorage, secrets and codes blanked. */
import { AsyncLocalStorage } from 'node:async_hooks';
import { relative } from 'node:path';
import pino from 'pino';

export interface RequestInfo { req: string; tap: string; screen: string; element: string; user: string; call: string }
export const request = new AsyncLocalStorage<RequestInfo>();

const SECRET = /^(.*_)?(digits|otp|pin|password|passcode|secret|token|link_key|authorization|message_address|api_key)$/i;
const OPEN_CODE = /(postal|post|zip|country|currency|area|bar|qr|error|dial|discount|promo|voucher|language)_?code$/i;
const isSecret = (name: string): boolean => SECRET.test(name) || (/(^|_)codes?$/i.test(name) && !OPEN_CODE.test(name));
const TEXTS = [/\bsk-[A-Za-z0-9_-]{16,}/g, /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi, /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]{5,}/g, /\bExponentPushToken\[[^\]]+\]/g, /\bAKIA[0-9A-Z]{16}\b/g, /\bAIza[\w-]{30,}/g, /\bgh[pousr]_[A-Za-z0-9]{20,}/g];

/** The one function every logged value passes. */
export function blank<T>(value: T, name = ''): T {
  if (value !== null && value !== undefined && value !== '' && name && isSecret(name) && typeof value !== 'object') return '[hidden]' as T;
  if (typeof value === 'string') return TEXTS.reduce((t, p) => t.replace(p, '[hidden]'), value as string).slice(0, 4000) as T;
  if (Array.isArray(value)) return value.map((v) => blank(v, name)) as T;
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, blank(v, k)])) as T;
  return value;
}

export interface Log { line(level: 'info' | 'warn' | 'error', fields: Record<string, unknown>): void; last(): Record<string, unknown>[] }
export function createLog(o: { file: string; build: string; version: string; quiet?: boolean }): Log {
  const last: Record<string, unknown>[] = [];
  const out = o.quiet ? null : pino({
    base: { build: o.build, version: o.version },
    formatters: { level: (label) => ({ level: label }) },
    timestamp: () => `,"ts":"${new Date().toISOString()}"`,
    messageKey: 'text',
  }, pino.destination({ dest: o.file || 1, sync: true, mkdir: true }));
  return {
    line(level, fields) {
      const safe = blank({ source: 'server', ...request.getStore(), ...fields });
      last.push({ ts: new Date().toISOString(), level, ...safe });
      if (last.length > 1000) last.shift();
      out?.[level](safe);
    },
    last: () => last,
  };
}
/** Name, message and the first line of our own code, for the log. */
export function describeError(error: unknown): { code: string; message: string; file: string; line: number } {
  const e = error instanceof Error ? error : new Error(String(error));
  const at = (e.stack ?? '').split('\n').map((l) => /(?:file:\/\/)?(\/[^():]+):(\d+):\d+/.exec(l)).filter((m) => m && !m[1]!.includes('node_modules'));
  const best = at.find((m) => m![1]!.includes('/shared/')) ?? at[0];
  return { code: e.name, message: e.message, file: best ? relative(process.cwd(), decodeURI(best[1]!)) : '', line: Number(best?.[2] ?? 0) };
}
