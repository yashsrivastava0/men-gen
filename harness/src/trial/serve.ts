/** Starts the app server of a build, waits until it answers, collects its lines, and keeps the preview alive (PLAN 2, row 13). */
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { HarnessError, exists, messageOf, newId, freePort } from '../core/index.ts';
import { clean } from './common.ts';
import type { TrialDeps } from './common.ts';
import type { BuiltApp, RunningApp, RunningProcess } from './types.ts';

export interface ServeOptions { mode: 'test' | 'preview'; dataDir: string; port?: number; store?: 'memory' | 'pg'; logFile?: string; onLine?: (line: string) => void }

const START_MS = 30_000;
const KEEP_LINES = 4000;
const WINDOW_MS = 600_000;
const FAILURES = 5;
const ERROR_LINE = /\b(?:[A-Z]\w*Error|error|uncaught|unhandled|crash)\b/i;

export function createServe(deps: TrialDeps) {
  const { processes, state, clock, paths } = deps;

  return async function serve(app: BuiltApp, o: ServeOptions): Promise<RunningApp> {
    const tsx = join(app.dir, 'node_modules', '.bin', 'tsx');
    if (!(await exists(tsx))) throw new HarnessError('not_run', 'The app server cannot start: tsx is not installed in the app.');
    await mkdir(o.dataDir, { recursive: true });
    if (o.logFile) await mkdir(dirname(o.logFile), { recursive: true });
    const lines: string[] = [];
    const port = o.port || (await freePort()); // chosen here: a boxed server's port must be known before it starts
    let current: RunningProcess | null = null;
    let stopping = false;
    let writing: Promise<unknown> = Promise.resolve();
    const quit = new AbortController();

    const note = (raw: string) => {
      const line = clean(raw, app.dir, paths.root);
      if (!line.trim()) return;
      lines.push(line);
      if (lines.length > KEEP_LINES) lines.splice(0, lines.length - KEEP_LINES);
      o.onLine?.(line);
      const file = o.logFile;
      if (file) writing = writing.then(() => appendFile(file, `${line}\n`)).catch(() => undefined); // the lines stay in memory
    };

    async function start(): Promise<RunningProcess> {
      const child = await processes.start(`app-server-${o.mode}`, [tsx, 'runtime/server/main.ts'], {
        cwd: app.dir, sandbox: 'model-code', readOnly: true, writable: [o.dataDir], serves: port,
        env: {
          MDE_MODE: o.mode, MDE_STORE: o.store ?? 'memory', MDE_PORT: String(port), MDE_DATA: o.dataDir, MDE_WEB: app.webDir,
          MDE_VERSION: state.build().app_version, MDE_BUILD: app.key,
        },
      });
      current = child;
      const timer = new AbortController();
      try {
        const ready = new Promise<number>((resolve) => {
          child.onLine((line) => {
            const match = /^READY (\d+)/.exec(line);
            if (match) resolve(Number(match[1]));
            else note(line);
          });
          const early = /^READY (\d+)/m.exec(child.output()); // printed before we listened
          if (early) resolve(Number(early[1]));
        });
        const answer = await Promise.race([
          ready,
          child.exited.then((code) => `it ended with code ${code}`),
          clock.sleep(START_MS, timer.signal).then(() => `no answer after ${START_MS / 1000} s`, () => 'stopped'),
        ]);
        if (typeof answer === 'string') {
          // what the store says about the app's rows is the app's fault, not the machine's: whoever wrote them is told
          const refused = lines.map((l) => /^error (?!bad_setting|in_use|bad_file)[a-z_]+: (.+)$/.exec(l)?.[1]).find(Boolean);
          throw new HarnessError(refused ? 'app_data' : 'not_run', refused ?? `The app server did not start: ${answer}. ${lines.slice(-6).join(' | ')}`);
        }
        // the line is printed by the app's own code: another number would send the harness, and its tests, to another program
        if (answer !== port) throw new HarnessError('not_run', `The app server did not start: it says port ${answer}, and it was given ${port}.`);
        const health = await fetch(`http://127.0.0.1:${port}/_health`, { signal: AbortSignal.timeout(10_000), redirect: 'error' });
        if (!health.ok) throw new HarnessError('not_run', `The app server is not healthy (${health.status}). ${lines.slice(-6).join(' | ')}`);
        return child;
      } catch (error) {
        await child.stop();
        throw error instanceof HarnessError ? error : new HarnessError('not_run', `The app server did not answer: ${messageOf(error)}`);
      } finally {
        timer.abort(new Error('started'));
      }
    }

    async function watch(first: RunningProcess): Promise<void> {
      let child = first;
      let failures: number[] = [];
      let wait = 1000;
      while (!stopping) {
        const code = await child.exited;
        while (!stopping) {
          const now = clock.ms();
          failures = [...failures.filter((at) => now - at < WINDOW_MS), now];
          note(`the preview server ended (code ${code}), failure ${failures.length} of ${FAILURES}`);
          state.log({ kind: 'process', result: 'fail', step: 'preview server ended', failures: failures.length });
          if (failures.length === 1) wait = 1000;
          if (failures.length >= FAILURES) return openFault(lines.slice(-10).join('\n'));
          await clock.sleep(wait, quit.signal).catch(() => undefined);
          wait = Math.min(wait * 2, 60_000);
          if (stopping) return;
          const next = await start().catch((error: unknown) => (note(messageOf(error)), null));
          if (next) {
            child = next;
            break;
          }
        }
      }
    }

    async function openFault(output: string): Promise<void> {
      const at = clock.now().toISOString();
      await state.saveFault({
        id: newId('flt'), key: '|process|runtime/server|preview|down', group: 'runtime/server|preview|down', screen: null, check: 'process', file: null,
        symbol: 'preview', code: 'down', message: `The preview server ended ${FAILURES} times in 10 minutes and stays down. Read its last lines.`,
        expected: null, got: output, book_lines: [], sorted_as: 'unsorted', status: 'open', attempts: 0, first_seen: at, last_seen: at,
      });
    }

    const child = await start();
    if (o.mode === 'preview') void watch(child).catch((error: unknown) => note(messageOf(error)));
    return {
      port,
      url: `http://127.0.0.1:${port}`,
      logs: () => [...lines],
      errors: () => lines.filter((l) => ERROR_LINE.test(l)),
      stop: async () => {
        stopping = true;
        quit.abort(new Error('stopped'));
        await current?.stop();
        await writing;
      },
    };
  };
}
