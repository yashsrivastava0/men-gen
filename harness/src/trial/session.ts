/** One trial: build the copy, take a slot, serve it, do the job, always stop and empty (design 7.14). Waiting for the slot is not counted. */
import { HarnessError, exists, messageOf } from '../core/index.ts';
import type { BrowserHouse } from './browser.ts';
import type { BuildResult, BuildOptions } from './build-web.ts';
import { clean } from './common.ts';
import type { ServeOptions } from './serve.ts';
import type { Slot, Slots } from './slots.ts';
import type { TaskLogs } from './task-logs.ts';
import type { BuiltApp, Problem, RunningApp, TaskRecord } from './types.ts';

export interface Trials {
  slots: Slots;
  browsers: BrowserHouse;
  logs: TaskLogs;
  buildWeb(appDir: string, o?: BuildOptions): Promise<BuildResult>;
  serve(app: BuiltApp, o: ServeOptions): Promise<RunningApp>;
  withApp<T>(tool: string, o: { task: TaskRecord; signal?: AbortSignal }, job: (running: RunningApp, app: BuiltApp, slot: Slot) => Promise<T>, fail: (text: string, problems?: Problem[]) => T, appDir?: string): Promise<T>;
}

export const problemLines = (problems: Problem[]) =>
  problems.slice(0, 40).map((p) => `${p.check}${p.file ? ` ${p.file}${p.line ? `:${p.line}` : ''}` : p.screen ? ` ${p.screen}` : ''}: ${p.message}`);

export function createWithApp(parts: Omit<Trials, 'withApp'>, closeTap: (task: string) => Promise<void>, root: string): Trials['withApp'] {
  return async (tool, o, job, fail, appDir = o.task.copy ?? '') => {
    if (!appDir || !(await exists(appDir))) return fail(`${tool}: did-not-run  this task has no copy of the app`);
    await closeTap(o.task.id); // or a task would wait for the slot that its own tap session holds
    let slot: Slot | null = null;
    let running: RunningApp | null = null;
    try {
      slot = await parts.slots.take(o.signal);
      const built = await parts.buildWeb(appDir, o.signal ? { signal: o.signal } : {});
      if (!built.ok) {
        parts.logs.add(o.task.id, 'build', problemLines(built.problems));
        const word = built.problems.some((p) => p.message.startsWith('did-not-run')) ? 'did-not-run' : 'fail';
        return fail(`${tool}: ${word}  the app does not build\n${problemLines(built.problems).join('\n')}`, built.problems);
      }
      running = await parts.serve(built.app, { mode: 'test', dataDir: slot.dataDir, logFile: slot.logFile });
      return await job(running, built.app, slot);
    } catch (error) {
      if (o.signal?.aborted) throw error;
      const code = error instanceof HarnessError ? error.code : '';
      const say = clean(messageOf(error), appDir, root).split('\n')[0] ?? '';
      return fail(code === 'not_found' || code === 'bad_args' ? `error ${code}: ${say}` : `${tool}: did-not-run  ${say}`);
    } finally {
      if (running) parts.logs.add(o.task.id, 'server', running.logs());
      await running?.stop();
      await slot?.release();
    }
  };
}
