/**
 * The harness's end of the ways into and out of the Linux box (sandbox-linux.ts). Only the ports the caller names are
 * carried: there is no other way between the box and this machine.
 */
import { linkSync, lstatSync, mkdtempSync, rmSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';

export interface Ports { reach?: number[]; serves?: number }
export interface Relay { dir: string; close(): void }

export async function openRelay(temp: string, ports: Ports): Promise<Relay> {
  const dir = mkdtempSync(join(temp, 'r-')); // short: a socket's path may have 107 letters
  const own = mkdtempSync(join(temp, 's-')); // no box sees it
  const servers: net.Server[] = [];
  const live = new Set<net.Socket>();
  const close = (): void => {
    for (const server of servers) server.close();
    for (const socket of live) socket.destroy();
    for (const folder of [dir, own]) rmSync(folder, { recursive: true, force: true });
  };
  const listen = (at: net.ListenOptions, target: () => (net.NetConnectOpts & { done?(): void }) | null): Promise<void> => new Promise((done, fail) => {
    const server = net.createServer((from) => {
      const where = target();
      if (!where) return void from.destroy();
      const to = net.connect(where);
      if (where.done) to.once('connect', where.done).once('close', where.done);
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
      let n = 0;
      await listen({ host: '127.0.0.1', port: ports.serves }, () => taken(path, join(own, `${(n += 1)}`)));
    }
  } catch (error) {
    close();
    throw error;
  }
  return { dir, close };
}

/**
 * The box can write the folder of `path`: a link put there must not lead the harness to another socket of this machine,
 * also when it is put there between the look and the call. So the thing itself is taken to a place the box does not
 * see (a hard link; of a symbolic link it takes the link, never its target), looked at there, and called there.
 */
function taken(path: string, as: string): { path: string; done(): void } | null {
  const done = (): void => rmSync(as, { force: true });
  try {
    linkSync(path, as);
    if (lstatSync(as).isSocket()) return { path: as, done };
  } catch {
    // nothing serves there yet
  }
  done();
  return null;
}
