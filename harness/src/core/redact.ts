/** The one function every log, transcript, tool result and event passes through. */
const PATTERNS: [string, RegExp][] = [
  ['key', /\bsk-[A-Za-z0-9_-]{16,}/g],
  ['key', /\bAIza[0-9A-Za-z_-]{30,}/g],
  ['key', /\bAKIA[0-9A-Z]{16}\b/g],
  ['token', /\bgh[pousr]_[A-Za-z0-9]{20,}/g],
  ['token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g],
  ['token', /\bExponentPushToken\[[^\]]+\]/g],
  ['token', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{5,}/g],
  ['auth', /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{12,}/gi],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g],
];
const SECRET_NAMES = /((?:api[_-]?key|secret|password|passwd|access_token|refresh_token|authorization)["']?\s*[:=]\s*["'])([^\s"',}]{8,})/gi;

const known = new Set<string>();

/** Values loaded from .env are hidden wherever they appear, whatever they look like. */
export function rememberSecret(value: string | undefined): void {
  if (value && value.length >= 8) known.add(value);
}

export function redact(text: string): string {
  let out = text;
  for (const value of known) out = out.split(value).join('[hidden]');
  for (const [name, pattern] of PATTERNS) out = out.replace(pattern, `[hidden ${name}]`);
  return out.replace(SECRET_NAMES, '$1[hidden]');
}

export function redactDeep<T>(value: T): T {
  if (typeof value === 'string') return redact(value) as T;
  if (Array.isArray(value)) return value.map(redactDeep) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactDeep(v)])) as T;
  }
  return value;
}
