/**
 * Lets a phone on the same Wi-Fi reach the preview, which listens on this computer only. It is open only while the
 * phone preview is on (design 8.1 rule 7). The app server keeps /debug and /__test to this computer: every request
 * that passes here says it was passed on, so the server refuses those, and they are refused here too.
 */
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { HarnessError } from '../core/index.ts';

const LOCAL_ONLY = /^\/+(debug|__test)(\/|\?|$)/i;

export async function openRelay(previewUrl: string, address: string): Promise<{ port: number; stop(): Promise<void> }> {
  const to = new URL(previewUrl);
  if (to.hostname !== '127.0.0.1') throw new HarnessError('refused', 'Only the preview on this computer can be passed on to a phone.');
  let own = '';
  const server: Server = createServer((req, res) => {
    const path = req.url ?? '/';
    const no = (status: number, say: string) => res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }).end(say);
    if (req.headers.host !== own) return void no(421, `Open the app as http://${own}`); // another name for us: a foreign website
    if (LOCAL_ONLY.test(path)) return void no(403, 'Only from the computer that runs the app.');
    const on = request({ host: '127.0.0.1', port: to.port, path, method: req.method, headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress ?? 'phone' } }, (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.headers);
      answer.pipe(res);
    });
    on.on('error', () => void (res.headersSent ? res.destroy() : no(502, 'The preview does not answer. Is the harness still running?')));
    req.pipe(on);
  });
  const listen = (port: number) => new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, address, () => { server.off('error', reject); resolve(); });
  });
  // the preview's own port number on the network address, so the address on the phone stays the same
  await listen(Number(to.port)).catch(() => listen(0));
  const { port } = server.address() as AddressInfo;
  own = `${address}:${port}`;
  return {
    port,
    stop: () => new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections();
    }),
  };
}
