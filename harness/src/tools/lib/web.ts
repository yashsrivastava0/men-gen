/**
 * Reading one public page (design 5.3, `web_fetch`): https only, listed sites only, never an address of this computer or
 * a private network, also not after a redirect, and never more than a set size. What comes back is data, never trusted.
 */
import { lookup } from 'node:dns/promises';
import { request as plain } from 'node:http';
import { request as secure } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { fail } from './errors.ts';

export interface WebAddress { address: string; family: number }
export interface WebAnswer { status: number; headers: Record<string, string | string[] | undefined>; body: Buffer; cut: boolean }
/** The network as the tool sees it; tests give their own. */
export interface WebNet {
  lookup(host: string): Promise<WebAddress[]>;
  get(url: URL, at: WebAddress, o: { maxBytes: number; signal: AbortSignal }): Promise<WebAnswer>;
}

const HOPS = 3;

const notPublic4 = new BlockList();
for (const [network, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]] as const) notPublic4.addSubnet(network, bits, 'ipv4');
// for IPv6 the other way round: only global unicast, without the blocks that carry an IPv4 address or are for documents
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const odd6 = new BlockList();
for (const [network, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) odd6.addSubnet(network, bits, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) return !notPublic4.check(address, 'ipv4');
  return kind === 6 && global6.check(address, 'ipv6') && !odd6.check(address, 'ipv6');
}

/** Why this address may not be asked for; null when it may. */
export function addressRefusal(url: URL, domains: readonly string[]): string | null {
  if (url.protocol !== 'https:') return 'only https addresses are read';
  if (url.username || url.password) return 'an address with a name or password is not read';
  if (url.port) return 'only the usual port is read';
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host)) return 'an address given as a number is not read';
  if (!domains.some((d) => host === d || host.endsWith(`.${d}`))) return `the site ${host} is not on the list. Listed: ${domains.join(', ') || 'none'}`;
  return null;
}

export async function fetchPage(address: string, o: { domains: readonly string[]; maxBytes: number; net: WebNet; signal: AbortSignal }): Promise<{ url: string; text: string; cut: boolean }> {
  let url = URL.canParse(address) ? new URL(address) : fail('bad_args', `"${address.slice(0, 100)}" is not an address`, 'Give a full https address.');
  for (let hop = 0; hop <= HOPS; hop += 1) {
    const why = addressRefusal(url, o.domains);
    if (why) fail('refused', why, 'Go on without that page.');
    const found = await o.net.lookup(url.hostname).catch(() => fail('not_found', `there is no site ${url.hostname}, or no internet`, 'Go on without it.'));
    if (!found.length || found.some((f) => !isPublicAddress(f.address))) fail('refused', `${url.hostname} points to this computer or a private network`, 'Go on without that page.');
    const answer = await o.net.get(url, found[0]!, { maxBytes: o.maxBytes, signal: o.signal }).catch(() => (o.signal.aborted
      ? fail('timeout', 'the page did not come in time', 'Go on without it.')
      : fail('not_found', 'the page could not be read', 'Try another page, or go on without it.')));
    const header = (name: string): string => String(answer.headers[name] ?? '');
    if (answer.status >= 300 && answer.status < 400 && header('location')) {
      url = URL.canParse(header('location'), url) ? new URL(header('location'), url) : fail('not_found', 'the page sends on to an address that is none', 'Go on without it.');
      continue; // judged again from the start
    }
    if (answer.status !== 200) fail('not_found', `the page answered ${answer.status}`, 'Try another page, or go on without it.');
    const type = header('content-type').toLowerCase();
    if (!/^(text\/|application\/(json|xml|xhtml\+xml))/.test(type)) fail('refused', `the page is not text (${type.split(';')[0] || 'no type'})`, 'Only text pages are read.');
    if (header('content-encoding') && header('content-encoding') !== 'identity') fail('refused', 'the page came packed although plain text was asked for', 'Go on without it.');
    const body = answer.body.toString('utf8');
    return { url: url.href, text: type.includes('html') ? textOfHtml(body) : body, cut: answer.cut };
  }
  return fail('refused', `the page sends on more than ${HOPS} times`, 'Go on without it.');
}

const SKIPPED = new Set(['script', 'style', 'noscript', 'svg', 'template', 'nav', 'footer']);
const BLOCKS = new Set(['p', 'div', 'li', 'ul', 'ol', 'br', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'tr', 'table', 'pre', 'section', 'article', 'header', 'main']);
const ENTITIES: Record<string, string> = { lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", amp: '&' };

/** The words of a page. One pass from left to right: a broken page cannot make it slow. */
export function textOfHtml(html: string): string {
  const out: string[] = [];
  let at = 0;
  while (at < html.length) {
    const open = html.indexOf('<', at);
    if (open < 0) {
      out.push(html.slice(at));
      break;
    }
    out.push(html.slice(at, open));
    if (html.startsWith('<!--', open)) {
      const end = html.indexOf('-->', open + 4);
      at = end < 0 ? html.length : end + 3;
      continue;
    }
    const close = html.indexOf('>', open + 1);
    if (close < 0) break;
    const tag = /^<(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(html.slice(open, open + 24));
    const name = tag?.[2]?.toLowerCase() ?? '';
    at = close + 1;
    if (tag && !tag[1] && SKIPPED.has(name) && html[close - 1] !== '/') {
      const end = new RegExp(`</${name}\\s*>`, 'gi');
      end.lastIndex = at;
      at = end.exec(html) ? end.lastIndex : html.length;
    } else if (BLOCKS.has(name)) out.push('\n');
  }
  return out.join('').replace(/&(lt|gt|quot|apos|nbsp|#39|amp);/g, (_, e: string) => ENTITIES[e]!).replace(/[ \t\r]+/g, ' ').replace(/ ?\n[\n ]*/g, '\n').trim();
}

export const realNet: WebNet = {
  lookup: (host) => lookup(host, { all: true, verbatim: true }),
  get: (url, at, o) => new Promise((resolve, reject) => {
    const send = url.protocol === 'https:' ? secure : plain;
    const req = send(url, {
      method: 'GET', signal: o.signal, agent: false,
      headers: { accept: 'text/html, text/markdown, text/plain, application/json', 'accept-encoding': 'identity', 'user-agent': 'mobigen-harness' },
      // the address that was just checked and no other: a second look-up could answer with a private one
      lookup: (_host, options, done) => (options.all ? done(null, [at]) : done(null, at.address, at.family)),
    }, (res) => {
      const parts: Buffer[] = [];
      let size = 0;
      const answer = (cut: boolean): void => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(parts), cut });
      res.on('data', (chunk: Buffer) => {
        const room = o.maxBytes - size;
        parts.push(chunk.length > room ? chunk.subarray(0, room) : chunk);
        size += chunk.length;
        if (chunk.length > room) {
          answer(true);
          req.destroy();
        }
      });
      res.on('end', () => answer(false));
      res.on('error', reject);
    });
    req.on('error', reject);
    req.end();
  }),
};
