/** An address from outside -> a route of the app and its values. Pure (design 3.2, "Outside link"). */
import type { LinkSpec } from '../../contract';

export interface LinkHit { from: string; route: string; values: Record<string, string> }

/** Path and query of any address: `https://x.org/join/abc?y=1`, `myapp://join/abc`, `/join/abc`. */
export function splitAddress(address: string, scheme = ''): { path: string; query: Record<string, string> } {
  let rest = address.trim();
  if (scheme && rest.toLowerCase().startsWith(`${scheme.toLowerCase()}://`)) rest = `/${rest.slice(scheme.length + 3)}`;
  else rest = rest.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/?#]*/i, '');
  rest = rest.split('#')[0] ?? '';
  const [rawPath = '', rawQuery = ''] = rest.split(/\?(.*)/s);
  const query: Record<string, string> = {};
  for (const pair of rawQuery.split('&')) {
    if (!pair) continue;
    const at = pair.indexOf('=');
    query[decode(at < 0 ? pair : pair.slice(0, at))] = at < 0 ? '' : decode(pair.slice(at + 1));
  }
  const path = `/${rawPath.split('/').filter(Boolean).join('/')}`;
  return { path, query };
}

function decode(text: string): string {
  try {
    return decodeURIComponent(text.replace(/\+/g, ' '));
  } catch {
    return text;
  }
}

/** Values of `/join/:link_key` or `/join/{link_key}` in a path, or null when it does not fit. */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const want = pattern.split('/').filter(Boolean);
  const have = path.split('/').filter(Boolean);
  if (want.length !== have.length) return null;
  const values: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    const w = want[i] ?? '';
    const h = have[i] ?? '';
    const name = /^:(\w+)$/.exec(w)?.[1] ?? /^\{(\w+)\}$/.exec(w)?.[1];
    if (name) values[name] = decode(h);
    else if (w !== h) return null;
  }
  return values;
}

export function matchLink(links: readonly LinkSpec[], address: string, scheme = ''): LinkHit | null {
  const { path, query } = splitAddress(address, scheme);
  // Fixed words win over places for a value: /tasks/new before /tasks/:task_id.
  const sorted = [...links].sort((a, b) => holes(a.path) - holes(b.path));
  for (const link of sorted) {
    const values = matchPath(link.path, path);
    if (values) return { from: link.from, route: link.route, values: { ...query, ...values } };
  }
  return null;
}
const holes = (path: string) => (path.match(/:|\{/g) ?? []).length;
