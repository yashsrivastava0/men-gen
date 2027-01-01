/**
 * The harness's end of the ways into and out of the Linux box (sandbox-linux.ts). Only the ports the caller names are
 * carried: there is no other way between the box and this machine.
 */
import { lstatSync, mkdtempSync, rmSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';

export interface Ports { reach?: number[]; serves?: number }
export interface Relay { dir: string; close(): void }

export async function openRelay(temp: string, ports: Ports): Promise<Relay> {
  const dir = mkdtempSync(join(temp, 'r-')); // short: a socket's path may have 107 letters
  const servers: net.Server[] = [];
  const live = new Set<net.Socket>();
  const close = (): void => {
    for (const server of servers) server.close();
    for (const socket of live) socket.destroy();
    rmSync(dir, { recursive: true, force: true });
  };
  const listen = (at: net.ListenOptions, target: () => net.NetConnectOpts | null): Promise<void> => new Promise((done, fail) => {
    const server = net.createServer((from) => {
      const where = target();
      if (!where) return void from.destroy();
      const to = net.connect(where);
      for (const socket of [from, to]) {
        live.add(socket);
        socket.once('close', () => live.delete(socket));
      }
      from.on('error', () => to.destroy());
      to.on('error', () => from.destroy());
      from.pipe(to).pipe(from);
    });
    servers.push(server);
    server.once('error', fail);
    server.listen(at, () => { server.unref(); done(); });
  });
  try {
    for (const port of ports.reach ?? []) await listen({ path: join(dir, `reach-${port}.sock`) }, () => ({ host: '127.0.0.1', port }));
    if (ports.serves) {
      const path = join(dir, 'serve.sock');
      // the box can write this folder: a link put there must not lead the harness to another socket of this machine
      await listen({ host: '127.0.0.1', port: ports.serves }, () => (isSocket(path) ? { path } : null));
    }
  } catch (error) {
    close();
    throw error;
  }
  return { dir, close };
}

function isSocket(path: string): boolean {
  try {
    return lstatSync(path).isSocket();
  } catch {
    return false;
  }
}
