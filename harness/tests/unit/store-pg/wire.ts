/**
 * For the tests only: the few messages of Postgres' own protocol that the store needs, so the store's SQL can run on a
 * real server where the driver "pg" is not installed. No password and no TLS: a private local cluster with `trust`.
 */
import { connect as tcp, type Socket } from 'node:net';

interface Result { rows: Record<string, unknown>[] }
interface Runner { exec(sql: string): Promise<unknown>; query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> }

const int = (n: number, bytes: 2 | 4 = 4): Buffer => { const b = Buffer.alloc(bytes); b.writeIntBE(n, 0, bytes); return b; };
const text = (s: string): Buffer => Buffer.from(`${s}\0`);
const message = (type: string, ...parts: Buffer[]): Buffer => {
  const body = Buffer.concat(parts);
  return Buffer.concat([Buffer.from(type), int(body.length + 4), body]);
};
const strings = (body: Buffer): string[] => body.toString('utf8').split('\0');

class Wire {
  private buffer = Buffer.alloc(0);
  private columns: { name: string; type: number }[] = [];
  private rows: Result['rows'] = [];
  private failed: Error | null = null;
  private waiting: { resolve(r: Result): void; reject(e: Error): void } | null = null;
  private readonly socket: Socket;

  private constructor(socket: Socket) {
    this.socket = socket;
    socket.on('data', (piece) => this.read(piece));
    socket.on('error', (error) => { this.waiting?.reject(error); this.waiting = null; });
  }
  static async open(url: URL): Promise<Wire> {
    const wire = new Wire(tcp(Number(url.port), url.hostname));
    const settings = ['user', url.username, 'database', url.pathname.slice(1), 'options', '-c TimeZone=UTC -c client_min_messages=warning'];
    const body = Buffer.concat([int(196_608), ...settings.map(text), Buffer.from('\0')]);
    await wire.ask(Buffer.concat([int(body.length + 4), body]));
    return wire;
  }
  private ask(bytes: Buffer): Promise<Result> {
    return new Promise((resolve, reject) => { this.waiting = { resolve, reject }; this.socket.write(bytes); });
  }
  run(sql: string, params: unknown[] = []): Promise<Result> {
    if (!params.length) return this.ask(message('Q', text(sql)));
    const values = params.flatMap((p) => {
      if (p === null) return [int(-1)];
      const bytes = Buffer.from(typeof p === 'boolean' ? (p ? 't' : 'f') : String(p));
      return [int(bytes.length), bytes];
    });
    return this.ask(Buffer.concat([
      message('P', text(''), text(sql), int(0, 2)), message('B', text(''), text(''), int(0, 2), int(params.length, 2), ...values, int(0, 2)),
      message('D', Buffer.from('P'), text('')), message('E', text(''), int(0)), message('S'),
    ]));
  }
  end(): void { this.socket.end(message('X')); }

  private read(piece: Buffer): void {
    this.buffer = Buffer.concat([this.buffer, piece]);
    while (this.buffer.length >= 5 && this.buffer.length >= this.buffer.readInt32BE(1) + 1) {
      const end = this.buffer.readInt32BE(1) + 1;
      this.take(String.fromCharCode(this.buffer[0]!), this.buffer.subarray(5, end));
      this.buffer = this.buffer.subarray(end);
    }
  }
  private take(type: string, body: Buffer): void {
    if (type === 'R' && body.readInt32BE(0) !== 0) this.waiting?.reject(new Error('the test server must trust local users'));
    if (type === 'T') {
      this.columns = [];
      let at = 2;
      for (let i = 0; i < body.readInt16BE(0); i += 1) {
        const stop = body.indexOf(0, at);
        this.columns.push({ name: body.toString('utf8', at, stop), type: body.readInt32BE(stop + 7) });
        at = stop + 19;
      }
    }
    if (type === 'D') {
      let at = 2;
      this.rows.push(Object.fromEntries(this.columns.map((column) => {
        const length = body.readInt32BE(at);
        at += 4;
        if (length < 0) return [column.name, null];
        const value = body.toString('utf8', at, at += length);
        return [column.name, column.type === 16 ? value === 't' : column.type === 21 || column.type === 23 ? Number(value) : value];
      })));
    }
    if (type === 'E') {
      const fields = Object.fromEntries(strings(body).filter(Boolean).map((f) => [f[0]!, f.slice(1)]));
      this.failed ??= Object.assign(new Error(fields['M']), { code: fields['C'], constraint: fields['n'], table: fields['t'], column: fields['c'] });
    }
    if (type === 'Z') {
      const { waiting, rows, failed } = this;
      [this.waiting, this.rows, this.columns, this.failed] = [null, [], [], null];
      if (failed) waiting?.reject(failed); else waiting?.resolve({ rows });
    }
  }
}

export async function connectWire(address: string) {
  const url = new URL(address);
  const idle: Wire[] = [], all = new Set<Wire>();
  const borrow = async <T>(job: (wire: Wire) => Promise<T>): Promise<T> => {
    const wire = idle.pop() ?? await Wire.open(url);
    all.add(wire);
    try { return await job(wire); } finally { idle.push(wire); }
  };
  const runner = (use: <T>(job: (wire: Wire) => Promise<T>) => Promise<T>): Runner => ({
    exec: (sql) => use((w) => w.run(sql)),
    query: <T>(sql: string, params?: unknown[]) => use((w) => w.run(sql, params)) as Promise<{ rows: T[] }>,
  });
  return {
    ...runner(borrow),
    transaction: <T>(fn: (tx: Runner) => Promise<T>): Promise<T> => borrow(async (wire) => {
      await wire.run('BEGIN');
      try {
        const result = await fn(runner((job) => job(wire)));
        await wire.run('COMMIT');
        return result;
      } catch (error) {
        await wire.run('ROLLBACK').catch(() => {});
        throw error;
      }
    }),
    close: async () => { for (const wire of all) wire.end(); all.clear(); idle.length = 0; },
  };
}
