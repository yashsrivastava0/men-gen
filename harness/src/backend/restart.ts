/**
 * Restart proofs: the app on the database gets its writes, is stopped the normal way or killed hard, starts again on the
 * same folder, and everything is read again (design 3.9).
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { Processes, RunningProcess, Verdict } from '../contracts/index.ts';
import { redact, freePort } from '../core/index.ts';
import type { ReplayCall } from './join.ts';
import type { ProofResult } from './proofs.ts';

export interface RestartOptions {
  appDir: string;
  dataDir: string; // empty or absent: the server fills it with the demo data
  things: string[]; // the app's tables; the stored answers are read as well
  calls?: ReplayCall[]; // writes made before the stop, as a person would
  how: 'clean' | 'killed';
  signal?: AbortSignal;
}
const START_MS = 60_000;

export async function restartProof(processes: Processes, o: RestartOptions): Promise<ProofResult> {
  let server: Server | null = null;
  const answer = (verdict: Verdict, say: string, rows = 0): ProofResult => ({ verdict, say: redact(say), tests: rows });
  try {
    await mkdir(o.dataDir, { recursive: true });
    server = await start(processes, o);
    for (const call of o.calls ?? []) await ask(server, '/__test/as', call, o.signal);
    const before = await readAll(server, o);
    const rows = Object.values(before).reduce<number>((sum, list) => sum + list.length, 0);
    if (!rows) return answer('did-not-run', 'There was nothing saved to read again.');
    if (o.how === 'clean') await server.process.stop();
    else await kill(server.process);
    server = null;
    server = await start(processes, o);
    const after = await readAll(server, o);
    const lost = Object.keys(before).find((thing) => !isDeepStrictEqual(before[thing], after[thing]));
    const stopped = o.how === 'clean' ? 'a normal restart' : 'a hard stop';
    return lost ? answer('fail', `The rows of ${lost} are not the same after ${stopped}.`, rows) : answer('pass', `${rows} rows read back the same after ${stopped}.`, rows);
  } catch (error) {
    return answer('did-not-run', error instanceof Error ? error.message : String(error));
  } finally {
    await server?.process.stop();
  }
}

interface Server { url: string; process: RunningProcess }

async function start(processes: Processes, o: RestartOptions): Promise<Server> {
  const serves = await freePort();
  const child = await processes.start('server-restart-proof', [join(o.appDir, 'node_modules/.bin/tsx'), 'runtime/server/main.ts'], {
    cwd: o.appDir, sandbox: 'model-code', readOnly: true, writable: [o.dataDir], serves, env: { MDE_MODE: 'test', MDE_STORE: 'pg', MDE_PORT: String(serves), MDE_DATA: o.dataDir },
    ...(o.signal ? { signal: o.signal } : {}),
  });
  let timer: NodeJS.Timeout | undefined;
  const port = await Promise.race([
    new Promise<string>((found) => {
      const look = (): void => { const line = /^READY (\d+)/m.exec(child.output()); if (line) found(line[1]!); };
      child.onLine(look);
      look();
    }),
    child.exited.then(() => null),
    new Promise<null>((late) => { timer = setTimeout(() => late(null), START_MS); }),
  ]);
  clearTimeout(timer);
  if (Number(port) !== serves) { // also when it names another port: that is another program of this computer
    await child.stop();
    throw new Error(`The app server did not start on the database: ${port === null ? child.output().trim().slice(-600) : `it says port ${port}, and it was given ${serves}`}`);
  }
  return { url: `http://127.0.0.1:${serves}`, process: child };
}

/** The whole group at once: tsx runs the server in a second process. */
async function kill(child: RunningProcess): Promise<void> {
  process.kill(-child.pid, 'SIGKILL');
  await child.exited;
}

async function ask(server: Server, path: string, body: unknown, signal?: AbortSignal): Promise<unknown> {
  const limit = AbortSignal.timeout(30_000);
  const answer = await fetch(server.url + path, {
    redirect: 'error', // a boxed server must not lead the harness to another address
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    ...(body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  // a refused call is an answer too; a table that cannot be read is not
  if (!answer.ok && path !== '/__test/as') throw new Error(`${path} answered ${answer.status}.`);
  return answer.json();
}

async function readAll(server: Server, o: RestartOptions): Promise<Record<string, unknown[]>> {
  const all: Record<string, unknown[]> = {};
  for (const thing of [...o.things, '_once']) all[thing] = (await ask(server, `/__test/data?thing=${encodeURIComponent(thing)}`, undefined, o.signal)) as unknown[];
  return all;
}
