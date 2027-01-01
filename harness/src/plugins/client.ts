/** One MCP server over stdio: a child process and newline-delimited JSON-RPC 2.0. Only what src/plugins asks of it. */
import { spawn, type ChildProcess } from 'node:child_process';
import { messageOf } from '../core/index.ts';

/** No answer in time, or the caller stopped waiting. */
export class Slow extends Error {}
/** The server answered with an error of its own: the message is the server's words, so they are untrusted. */
export class Refused extends Error {}

const LINE_MAX = 10_000_000;
const STDERR_KEPT = 2_000;
const GRACE_MS = 1_000;

const alive = new Set<number>(); // for an exit of the harness that closed nothing
process.once('exit', () => { for (const pid of alive) signalGroup(pid, 'SIGKILL'); });

function signalGroup(pid: number, signal: NodeJS.Signals): void {
  try { process.kill(-pid, signal); } catch { /* the group is gone */ }
}

interface Waiting { resolve(result: unknown): void; reject(error: Error): void }

export class Server {
  private readonly child: ChildProcess;
  private readonly waiting = new Map<number, Waiting>();
  private readonly closed: Promise<void>;
  private asked = 0;
  private partial = '';
  private errors = '';
  private gone: Error | null = null; // why nothing more comes; the first reason stays

  constructor(command: string[], o: { cwd: string; env: Record<string, string> }) {
    // its own process group, so closing it also ends what it started (npx, then node)
    this.child = spawn(command[0]!, command.slice(1), { cwd: o.cwd, env: o.env, detached: true, stdio: ['pipe', 'pipe', 'pipe'] });
    const { pid } = this.child;
    if (pid) alive.add(pid);
    this.child.on('error', (error) => this.end(`could not be started: ${messageOf(error)}`));
    this.child.once('exit', () => { if (pid) signalGroup(pid, 'SIGKILL'); }); // nothing it started keeps its output open
    this.closed = new Promise((resolve) => this.child.once('close', (code, signal) => {
      if (pid) alive.delete(pid);
      this.end(`ended with ${code === null ? signal : `code ${code}`}`);
      resolve();
    }));
    this.child.stdin!.on('error', () => undefined); // it is gone; 'close' says so
    this.child.stdout!.setEncoding('utf8').on('data', (chunk: string) => this.read(chunk));
    this.child.stderr!.setEncoding('utf8').on('data', (chunk: string) => { this.errors = (this.errors + chunk).slice(-STDERR_KEPT); });
  }

  /** The last line it wrote to stderr, to say why it did not start. */
  lastWords(): string {
    return this.errors.trim().split('\n').at(-1) ?? '';
  }

  request(method: string, params: object, o: { timeoutMs: number; signal?: AbortSignal | undefined }): Promise<unknown> {
    if (this.gone) return Promise.reject(this.gone);
    const id = (this.asked += 1);
    return new Promise((resolve, reject) => {
      const over = (): void => {
        clearTimeout(timer);
        o.signal?.removeEventListener('abort', giveUp);
        this.waiting.delete(id);
      };
      const giveUp = (): void => {
        over();
        this.notify('notifications/cancelled', { requestId: id });
        reject(new Slow());
      };
      const timer = setTimeout(giveUp, o.timeoutMs);
      this.waiting.set(id, { resolve: (result) => { over(); resolve(result); }, reject: (error) => { over(); reject(error); } });
      o.signal?.addEventListener('abort', giveUp, { once: true });
      if (o.signal?.aborted) giveUp();
      else this.send({ id, method, params });
    });
  }

  notify(method: string, params?: object): void {
    this.send({ method, ...(params ? { params } : {}) });
  }

  /** Closes its input, as the protocol says; a server that does not end then is ended. */
  async close(): Promise<void> {
    this.child.stdin!.end();
    for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
      if (await this.endedWithin(GRACE_MS)) return;
      if (this.child.pid) signalGroup(this.child.pid, signal);
    }
    await this.endedWithin(GRACE_MS);
  }

  private async endedWithin(ms: number): Promise<boolean> {
    let timer: NodeJS.Timeout | undefined;
    const late = new Promise<boolean>((resolve) => { timer = setTimeout(resolve, ms, false); });
    const ended = await Promise.race([this.closed.then(() => true), late]);
    clearTimeout(timer);
    return ended;
  }

  private send(message: object): void {
    if (!this.gone) this.child.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
  }

  private end(why: string): void {
    this.gone ??= new Error(why);
    for (const one of [...this.waiting.values()]) one.reject(this.gone);
  }

  private read(chunk: string): void {
    const lines = (this.partial + chunk).split('\n');
    this.partial = lines.pop()!;
    if (this.partial.length > LINE_MAX) {
      this.partial = '';
      this.end(`sent a line of more than ${LINE_MAX / 1_000_000} MB`);
      if (this.child.pid) signalGroup(this.child.pid, 'SIGKILL');
      return;
    }
    for (const line of lines) this.take(line.trim());
  }

  private take(line: string): void {
    if (!line) return;
    let message: { id?: number | string; method?: string; result?: unknown; error?: { message?: unknown } } | null;
    try {
      message = JSON.parse(line);
    } catch {
      // other words are a server's own log lines; a broken message would leave its caller waiting for nothing
      if (line.startsWith('{')) for (const one of [...this.waiting.values()]) one.reject(new Error('sent something that is not JSON'));
      return;
    }
    if (typeof message?.method === 'string') {
      // it asks us something (we offer nothing) or tells us something (nothing to do)
      if (message.id !== undefined) this.send({ id: message.id, ...(message.method === 'ping' ? { result: {} } : { error: { code: -32601, message: 'not supported' } }) });
      return;
    }
    const one = this.waiting.get(message?.id as number);
    if (!one) return;
    if (message!.error) one.reject(new Refused(String(message!.error.message)));
    else one.resolve(message!.result);
  }
}
