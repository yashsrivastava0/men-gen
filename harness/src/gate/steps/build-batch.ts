/** Step 5: once for the batch: types and house rules of everything, web build, start test (design 4.12). */
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, Problem, TaskRecord } from '../../contracts/index.ts';
import { messageOf } from '../../core/index.ts';
import type { BuiltBatch, GateDeps } from '../types.ts';
import { ownScreens } from '../kinds.ts';
import { tookOf } from '../text.ts';

export type BatchBuild =
  | { kind: 'ok'; built: BuiltBatch; problems: Problem[] } // problems: the start test's and the whole check's; the app does run
  | { kind: 'fail'; problems: Problem[] }
  | { kind: 'did-not-run'; why: string };

/** `checked`: false for an app that only has to run, such as the empty screens that tests are tried on. */
export async function buildAndStart(d: GateDeps, appDir: string, model: AppModel, slot: string, screens: string[], checked = true): Promise<BatchBuild> {
  let why = '';
  for (let attempt = 0; attempt < 3; attempt += 1) { // a step that did not run gets 2 retries
    try {
      const whole = checked ? await d.checks.whole(appDir, model) : { verdict: 'pass' as const, steps: [], text: '' };
      if (checked) d.state.log({ kind: 'check', result: whole.verdict, step: 'whole app', slot, ...tookOf(whole) });
      // the check has had its retries; this loop is for the build and the server
      if (whole.verdict === 'did-not-run') return { kind: 'did-not-run', why: whole.steps.flatMap((s) => (s.why ? [`${s.name}: ${s.why}`] : [])).join('; ') || 'the whole check did not run' };
      const web = await d.trials.buildWeb(appDir);
      if (!web.ok) return { kind: 'fail', problems: web.problems };
      const dataDir = join(d.paths.trial, slot, 'data');
      await rm(dataDir, { recursive: true, force: true });
      const running = await d.trials.serve(web.app, { mode: 'test', dataDir });
      try {
        const start = await d.trials.startTest(running, model, screens);
        return { kind: 'ok', built: { app: web.app, running }, problems: [...whole.steps.flatMap((s) => s.problems), ...start] };
      } catch (error) {
        await running.stop();
        throw error;
      }
    } catch (error) {
      why = messageOf(error);
    }
  }
  return { kind: 'did-not-run', why };
}

/** Each main place and every screen the batch changes. */
export function startScreens(model: AppModel, tasks: TaskRecord[]): string[] {
  const main = Object.values(model.screens).filter((s) => s.main).map((s) => s.id);
  return [...new Set([...main, ...tasks.flatMap(ownScreens)])].filter((s) => s in model.screens);
}
