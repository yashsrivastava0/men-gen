/** The address a phone on the same Wi-Fi uses. Local network only: no tunnel, nothing goes to the internet (design 3.10). */
import { networkInterfaces } from 'node:os';

type Nets = ReturnType<typeof networkInterfaces>;
const isPrivate = (a: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a);

export function lanAddress(nets: Nets = networkInterfaces()): string | null {
  const names = Object.keys(nets).sort((a, b) => Number(/^(utun|bridge|vmnet|docker)/.test(a)) - Number(/^(utun|bridge|vmnet|docker)/.test(b)) || (a < b ? -1 : 1));
  for (const name of names) for (const n of nets[name] ?? []) if (n.family === 'IPv4' && !n.internal && isPrivate(n.address)) return n.address;
  return null;
}

export function phoneLink(port: number, scheme: string, nets?: Nets): { ok: true; url: string; qr: string; say: string } | { ok: false; say: string } {
  const address = lanAddress(nets);
  if (!address) return { ok: false, say: 'This computer is not on a Wi-Fi or home network, so a phone cannot reach it.' };
  const url = `http://${address}:${port}`;
  return { ok: true, url, qr: `${scheme}://preview?server=${encodeURIComponent(url)}`, say: `Open ${url} on a phone in the same Wi-Fi. If it does not open: check the firewall, a VPN, or a guest network.` };
}
