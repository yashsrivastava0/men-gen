/** Links from outside: the generated table, then the app's own `links` hook of shared/rules (design 3.2). */
import { app } from '@generated/app';
import { links } from '@generated/links';
import * as rules from '@rules';
import type { LinkSpec } from '../../contract';
import { host } from './host';
import type { Person } from './host';
import { jumpTo } from './go';
import { matchLink } from './link-match';
import type { Values } from './values';

/**
 * shared/rules/index.ts may export `links`: route name -> function, usually the `link.ts` of that screen's folder.
 * It may keep a value first and answers where to go; null means: do nothing.
 */
export type LinkHook = (link: { route: string; values: Values; user: Person | null; shared: Record<string, unknown> }) =>
  { route: string; values?: Values } | null;

/** true when the address belongs to the app and was opened */
export function openLink(address: string): boolean {
  const hit = matchLink(links as readonly LinkSpec[], address, app.scheme);
  if (!hit) return false;
  const hook = (rules as unknown as { links?: Record<string, LinkHook> }).links?.[hit.route];
  let to: { route: string; values?: Values } | null = hit;
  if (hook) {
    try {
      to = hook({ route: hit.route, values: hit.values, user: host.person(), shared: host.shared() });
    } catch (error) {
      host.log('link_rule_failed', { route: hit.route, error: String(error) });
    }
  }
  host.log('link_opened', { from: hit.from, route: to?.route ?? '' });
  return to ? jumpTo(to.route, to.values ?? {}, {}, 'link') : false;
}
