/** Step 5: once for the batch: types and house rules of everything, web build, start test (design 4.12). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, Problem, TaskRecord } from '../../contracts/index.ts';
import { HarnessError, messageOf } from '../../core/index.ts';
import { problem, type BuiltBatch, type GateDeps } from '../types.ts';
import { ownScreens } from '../kinds.ts';
import { tookOf } from '../text.ts';

export type BatchBuild =
  | { kind: 'ok'; built: BuiltBatch; problems: Problem[] } // problems: the start test's and the whole check's; the app does run
  | { kind: 'fail'; problems: Problem[] }
  | { kind: 'did-not-run'; why: string };

/** A web build under way beside the checks: with a fast model the gate is what a build waits for. */
export interface WebAhead { result: Promise<Awaited<ReturnType<GateDeps['trials']['buildWeb']>>>; stop(): Promise<void> }
export function webAhead(d: GateDeps, appDir: string): WebAhead {
  const abort = new AbortController();
  const result = d.trials.buildWeb(appDir, { signal: abort.signal });
  result.catch(() => undefined); // heard by whoever asks for it; a batch that left first does not
  return { result, stop: async () => { abort.abort(); await result.catch(() => undefined); } };
}

/**
 * `checked`: false for an app that only has to run, such as the empty screens that tests are tried on. 'as-it-was' for an
 * older version: it has to hold together and start, but a house rule that is younger than the version may not keep a person from it.
 */
export async function buildAndStart(d: GateDeps, appDir: string, model: AppModel, slot: string, screens: string[], checked: boolean | 'as-it-was' = true, ahead?: WebAhead): Promise<BatchBuild> {
  let why = '';
  for (let attempt = 0; attempt < 3; attempt += 1) { // a step that did not run gets 2 retries
    const building = (attempt === 0 && ahead) || webAhead(d, appDir);
    try {
      const whole = checked ? await d.checks.whole(appDir, model) : { verdict: 'pass' as const, steps: [], text: '' };
      if (checked) d.state.log({ kind: 'check', result: whole.verdict, step: 'whole app', slot, ...tookOf(whole) });
      // the check has had its retries; this loop is for the build and the server
      if (whole.verdict === 'did-not-run') return { kind: 'did-not-run', why: whole.steps.flatMap((s) => (s.why ? [`${s.name}: ${s.why}`] : [])).join('; ') || 'the whole check did not run' };
      const web = await building.result;
      if (!web.ok) return { kind: 'fail', problems: web.problems };
      const dataDir = join(d.paths.trial, slot, 'data');
      await rm(dataDir, { recursive: true, force: true });
      const running = await d.trials.serve(web.app, { mode: 'test', dataDir });
      try {
        const start = await d.trials.startTest(running, model, screens);
        return { kind: 'ok', built: { app: web.app, running }, problems: [...whole.steps.filter((s) => checked !== 'as-it-was' || s.name === 'parse' || s.name === 'types').flatMap((s) => s.problems), ...start] };
      } catch (error) {
        await running.stop();
        throw error;
      }
    } catch (error) {
      why = messageOf(error);
      // the same rows would stop the server again: this is a fault of the app, and its writer hears it
      if (error instanceof HarnessError && error.code === 'app_data') return { kind: 'fail', problems: [problem('start', `The app cannot start with its demo rows: ${why}. Correct them in shared/demo/index.ts.`, { file: 'shared/demo/index.ts' })] };
    } finally {
      await building.stop(); // nothing may still write here when the next batch is staged
    }
  }
  return { kind: 'did-not-run', why };
}

/** Each main place, or where each person begins when the app has no main places, and every screen the batch changes. */
export function startScreens(model: AppModel, tasks: TaskRecord[]): string[] {
  const main = Object.values(model.screens).filter((s) => s.main).map((s) => s.id);
  const begins = Object.values(model.roles).map((r) => r.first_screen ?? '').filter((s) => s in model.screens);
  const always = main.length ? main : begins.length ? begins : Object.keys(model.screens).sort().slice(0, 1);
  return [...new Set([...always, ...tasks.flatMap(ownScreens)])].filter((s) => s in model.screens);
}
