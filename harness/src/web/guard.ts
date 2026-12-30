/** Keeps other websites out: exact Host, exact Origin on writes, a token made new at each start (design 8.1, "Keeping others out"). */
import { randomBytes, timingSafeEqual } from 'node:crypto';

export type Refusal = { status: 403 | 421; say: string } | null;

export function newToken(): string {
  return randomBytes(24).toString('base64url');
}

/** Every request: a page that reaches us under another name is a foreign website (DNS rebinding). */
export function checkHost(host: string | undefined, port: number): Refusal {
  return host === `127.0.0.1:${port}` ? null : { status: 421, say: `Open this page as http://127.0.0.1:${port}/` };
}

/** Every write: only our own page may press a button. A missing Origin is refused too. */
export function checkWrite(headers: { origin?: string; token?: string }, port: number, token: string): Refusal {
  if (headers.origin !== `http://127.0.0.1:${port}`) return { status: 403, say: 'This request came from another page. Nothing was done.' };
  const given = Buffer.from(headers.token ?? '');
  const wanted = Buffer.from(token);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
    return { status: 403, say: 'This page is from an earlier start of the harness. Load it again.' };
  }
  return null;
}

/** No outside script, font, picture or frame around us; the preview is the only frame inside. */
export const SAFE_HEADERS: Record<string, string> = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; "
    + "frame-src http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'cross-origin-resource-policy': 'same-origin',
  'cache-control': 'no-store',
};
