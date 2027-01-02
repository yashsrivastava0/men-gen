/**
 * For tests/calls (vitest): an app server with a world and no browser. The server is started as its own process with the
 * names fixed in runtime/contract.ts, so a call runs through the same wrapper, store and call log as in the app.
 */
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SERVER_READY, type StartingState } from '../contract';
import { serverLink, type ServerLink } from './server-link';

export interface CallWorld extends Omit<ServerLink, 'clock' | 'url'> {
  now(): Promise<string>;
  set(moment: string): Promise<void>;
  advance(ms: number): Promise<void>;
  end(): Promise<void>;
}

const START_LIMIT_MS = 30_000;

/** What the tests of this file did, read by vitest-setup.ts: a test that fails before it acts says nothing about a handler. */
export interface Acted { worlds: number; acts: number }
const KEY = Symbol.for('app.calls.acted');
export const acted = ((globalThis as Record<symbol, unknown>)[KEY] ??= { worlds: 0, acts: 0 }) as Acted;

export async function startCalls(first: StartingState = { base: 'typical' }, options: { app?: string; store?: 'memory' | 'pg' } = {}): Promise<CallWorld> {
  const app = options.app ?? process.cwd();
  const data = await mkdtemp(join(tmpdir(), 'app-calls-'));
  // tsx as a loader, not as a program: the program opens a socket in /tmp, which the safety box of a build refuses.
  // The loader keeps its cache in the temp folder, so the server gets the one the test runner was given.
  const child = spawn(process.execPath, ['--import', 'tsx', 'runtime/server/main.ts'], {
    cwd: app, stdio: ['ignore', 'pipe', 'pipe'],
    env: { NODE_ENV: 'test', PATH: process.env.PATH ?? '', HOME: process.env.HOME ?? '', TMPDIR: tmpdir(), MDE_MODE: 'test', MDE_STORE: options.store ?? 'memory', MDE_PORT: '0', MDE_DATA: data, MDE_LOG: join(data, 'app.jsonl') },
  });
  const ended = new Promise<void>((done) => { child.once('exit', () => done()); child.once('error', () => done()); });
  const end = async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
    const hard = setTimeout(() => child.kill('SIGKILL'), 5000);
    await ended;
    clearTimeout(hard);
    await rm(data, { recursive: true, force: true });
  };
  let said = '';
  const port = await new Promise<number>((found, refuse) => {
    const late = setTimeout(() => refuse(new Error(`error server_start: no "${SERVER_READY} <port>" within ${START_LIMIT_MS} ms. It said: ${said.slice(-1500)}`)), START_LIMIT_MS);
    const read = (piece: Buffer) => {
      said += String(piece);
      const line = said.match(new RegExp(`^${SERVER_READY} (\\d+)`, 'm'));
      if (line) { clearTimeout(late); found(Number(line[1])); }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    void ended.then(() => { clearTimeout(late); refuse(new Error(`error server_start: the app server ended at once. It said: ${said.slice(-1500)}`)); });
  }).catch(async (error: unknown) => { await end(); throw error; });

  const { clock, url: _url, ...link } = serverLink(`http://127.0.0.1:${port}`);
  // the rows the test was written for: more demo data, made at the same time or later, must not change a count or a highest number
  // a world loaded again on the same server is a new one too: most files start one server and load before each test
  const load = async (state: StartingState) => {
    try {
      const id = await link.load({ ...state, of_book: true });
      await clock(state.now ? { set: state.now, hold: true } : { hold: true });
      acted.worlds += 1;
      return id;
    } catch (error) {
      if (/error (test_switch|bad_state)/.test(String(error))) acted.worlds += 1; // refused: the test's own fault; no answer is the machine's
      throw error;
    }
  };
  try { await load(first); } catch (error) {
    await end(); // or a refused state would leave the server running
    throw error;
  }
  return {
    ...link, load, end,
    as: (user) => ({ call: (name, values) => { acted.acts += 1; return link.as(user).call(name, values); } }),
    now: () => clock({}),
    async set(moment) { acted.acts += 1; await clock({ set: moment }); },
    async advance(ms) { acted.acts += 1; await clock({ advance: ms }); },
  };
}
