/** The test switches of a running app server over HTTP (design 3.3). Used by the browser world and by the call tests. */
import type { CallLogRow, Envelope, StartingState } from '../contract';

export interface SentMessage { id?: string; to?: string; text?: string; [field: string]: unknown }
export type ClockMove = { set?: string; advance?: number; hold?: boolean; release?: boolean };

export interface ServerLink {
  url: string;
  load(state: StartingState): Promise<string>;
  clock(move: ClockMove): Promise<string>;
  fail(call: string, code: string, times?: number): Promise<void>;
  delay(call: string, ms: number): Promise<void>;
  session(user: string, ended: boolean): Promise<void>;
  as(user: string | null): { call(name: string, values?: Record<string, unknown>): Promise<Envelope> };
  data(thing: string): Promise<Record<string, unknown>[]>;
  data(thing: string, id: string): Promise<Record<string, unknown> | null>;
  /** The rows that came since the starting state was loaded: what a touch or a call has made. */
  added(thing: string): Promise<Record<string, unknown>[]>;
  calls(name?: string, user?: string): Promise<CallLogRow[]>;
  allCalls(name?: string, user?: string): Promise<CallLogRow[]>;
  messages(): Promise<SentMessage[]>;
  /** Waits until no call runs and nothing waits to be delivered; says what it waited for when that never comes. */
  idle(limitMs?: number): Promise<void>;
}

/** Some answers are a bare list, some an object around it: both are read, anything else is an error. */
function listIn<T>(answer: unknown, names: string[], what: string): T[] {
  if (Array.isArray(answer)) return answer as T[];
  if (answer && typeof answer === 'object') {
    for (const name of names) {
      const inside = (answer as Record<string, unknown>)[name];
      if (Array.isArray(inside)) return inside as T[];
    }
  }
  throw new Error(`error bad_answer: the app server gave no list for ${what}. Its answer began: ${JSON.stringify(answer)?.slice(0, 200)}`);
}

export function serverLink(url: string): ServerLink {
  const base = url.replace(/\/+$/, '');
  async function ask(method: 'GET' | 'POST', path: string, body?: unknown): Promise<unknown> {
    let reply: Response;
    try {
      reply = await fetch(base + path, {
        method,
        headers: body === undefined ? {} : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (cause) {
      throw new Error(`error no_server: ${method} ${path} got no answer from ${base}. Is the app server running in test mode?`, { cause });
    }
    const text = await reply.text();
    let answer: unknown = null;
    try { answer = text === '' ? null : JSON.parse(text); } catch { answer = text; }
    if (!reply.ok && !path.startsWith('/__test/as')) {
      throw new Error(`error test_switch: ${method} ${path} answered ${reply.status}: ${text.slice(0, 600)}`);
    }
    return answer;
  }

  async function allCalls(name?: string, user?: string): Promise<CallLogRow[]> {
    const query = new URLSearchParams();
    if (name) query.set('call', name);
    if (user) query.set('user', user);
    const rows = listIn<CallLogRow>(await ask('GET', `/__test/calls?${query}`), ['calls', 'rows'], 'the call log');
    return rows.filter((row) => (!name || row.call === name) && (!user || row.user === user));
  }

  async function data(thing: string): Promise<Record<string, unknown>[]>;
  async function data(thing: string, id: string): Promise<Record<string, unknown> | null>;
  async function data(thing: string, id?: string) {
    const query = new URLSearchParams({ thing });
    if (id !== undefined) query.set('id', id);
    const answer = await ask('GET', `/__test/data?${query}`);
    if (id === undefined) return listIn<Record<string, unknown>>(answer, ['rows', 'data'], thing);
    if (answer === null) return null;
    if (typeof answer === 'object' && !Array.isArray(answer)) {
      const box = answer as Record<string, unknown>;
      if ('row' in box) return box.row as Record<string, unknown> | null;
      if (!Array.isArray(box.rows)) return box;
    }
    return listIn<Record<string, unknown>>(answer, ['rows'], thing).find((row) => row.id === id) ?? null;
  }

  return {
    url: base,
    async load(state) {
      const answer = (await ask('POST', '/__test/load', state)) as { ok?: boolean; data?: string } | null;
      if (!answer?.ok) throw new Error(`error bad_state: the starting state was refused: ${JSON.stringify(answer)}`);
      return answer.data ?? '';
    },
    async clock(move) { return ((await ask('POST', '/__test/clock', move)) as { now: string }).now; },
    async fail(call, code, times) { await ask('POST', '/__test/fail', times === undefined ? { call, code } : { call, code, times }); },
    async delay(call, ms) { await ask('POST', '/__test/delay', { call, ms }); },
    async session(user, ended) { await ask('POST', '/__test/session', { user, ended }); },
    as: (user) => ({
      async call(name, values = {}) {
        const answer = await ask('POST', '/__test/as', { user, call: name, values });
        if (!answer || typeof answer !== 'object' || !('requestId' in answer)) {
          throw new Error(`error bad_answer: ${name} as ${user} gave no envelope: ${JSON.stringify(answer)?.slice(0, 300)}`);
        }
        return answer as Envelope;
      },
    }),
    data,
    async added(thing) { return listIn<Record<string, unknown>>(await ask('GET', `/__test/data?${new URLSearchParams({ thing, added: '1' })}`), ['rows', 'data'], thing); },
    allCalls,
    /** Without refreshes and the runtime's own calls: what a person did (design 3.3). */
    async calls(name, user) { return (await allCalls(name, user)).filter((row) => row.by === 'press'); },
    async idle(limitMs = 10_000) {
      const until = performance.now() + limitMs;
      for (;;) {
        const seen = (await ask('GET', '/__test/idle')) as { idle: boolean; waitingFor?: string[] };
        if (seen.idle) return;
        if (performance.now() > until) throw new Error(`error not_idle: after ${limitMs} ms the app server still waits for: ${seen.waitingFor?.join(', ') || 'something it does not name'}`);
        await new Promise((next) => setTimeout(next, 25));
      }
    },
    async messages() { return listIn<SentMessage>(await ask('GET', '/__test/messages'), ['messages', 'rows'], 'the messages'); },
  };
}
