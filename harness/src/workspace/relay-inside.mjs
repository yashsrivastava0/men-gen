/**
 * Runs inside the Linux box, which has no network but its own loopback: node relay-inside.mjs <json> <command...>.
 * `reach`: a port of the machine outside the command may call. `serve`: the port the command listens on, for the harness.
 * Both travel over a socket file in `dir`; relay.ts holds the other end.
 */
import { spawn } from 'node:child_process';
import net from 'node:net';
import { constants } from 'node:os';
import { join } from 'node:path';

const [text, ...cmd] = process.argv.slice(2);
const { dir, reach = [], serve } = JSON.parse(text);
const join2 = (from, to) => {
  from.on('error', () => to.destroy());
  to.on('error', () => from.destroy());
  from.pipe(to).pipe(from);
};
const listen = (at, target) => new Promise((done, fail) => {
  const server = net.createServer((socket) => join2(socket, net.connect(target)));
  server.once('error', fail);
  server.listen(at, () => { server.unref(); done(); });
});

for (const port of reach) await listen({ host: '127.0.0.1', port }, { path: join(dir, `reach-${port}.sock`) });
if (serve) await listen({ path: join(dir, 'serve.sock') }, { host: '127.0.0.1', port: serve });
process.on('SIGTERM', () => undefined); // the command gets the same signal; this one ends when it does
const child = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit' });
child.on('error', (error) => { console.error(String(error)); process.exit(127); });
child.on('exit', (code, signal) => process.exit(code ?? 128 + (constants.signals[signal] ?? 0)));
