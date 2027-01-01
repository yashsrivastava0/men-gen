/** Puts the parts together: the only place, with `src/cli`, that sees them all (PLAN.md section 3). */
import { join } from 'node:path';
import type { BuildPaths, Conductor, HarnessConfig, IntakeResult, StateStore } from '../contracts/index.ts';
import { buildPaths, systemClock, writeAtomic } from '../core/index.ts';
import { existsSync } from 'node:fs';
import { keptSettings, loadConfig } from '../config/index.ts';
import { prepareStudio } from '../studio/build.ts';
import { mountStudio } from '../studio/routes.ts';
import { createWeb } from '../web/index.ts';
import { appFolderName } from './build-options.ts';
import { closeInOrder } from './close.ts';
import { checkBook, type IntakeOptions, type IntakeRequest } from './intake.ts';
import { makeParts, type Parts, type PracticeOptions } from './parts.ts';

export * from './build-options.ts';
export type { IntakeOptions, IntakeRequest } from './intake.ts';
export type { Parts, PracticeOptions } from './parts.ts';

export interface ComposeOptions {
  buildsDir: string;
  app: string; // the folder name below buildsDir; buildOptions() finds a free one
  env: Record<string, string | undefined>; // LLM_MODE and the keys; never logged
  practice?: PracticeOptions;
  /** `--settings`: laid over config/settings.yaml, and remembered by the build (see `keepSettings`) */
  settingsFile?: string;
  /** `--model`: this one model for every job; remembered too */
  model?: string;
  /** `--max-usd`: the most this process may spend */
  maxRunMicroUsd?: number;
  /** a line for the terminal (a plug-in that is not there); standard error when left out */
  tell?: (line: string) => void;
}

export interface Harness {
  config: HarnessConfig;
  paths: BuildPaths;
  state: StateStore;
  conductor: Conductor;
  parts: Parts;
  /** `studio` also serves Studio under /studio, building its page first when it has to */
  web(port: number, o?: { studio?: boolean; log?: (line: string) => void }): Promise<{ url: string; stop(): Promise<void> }>;
  /** phase 0 only; takes (folder, options) or one object with `bookDir`, as the commands call it */
  intake(book: string | IntakeRequest, options?: IntakeOptions): Promise<IntakeResult>;
  /** remembers `--settings` and `--model` in the build folder, so a later command uses them without being told */
  keepSettings(): Promise<void>;
  close(): Promise<void>;
}

export async function composeHarness(o: ComposeOptions): Promise<Harness> {
  const paths = buildPaths(o.buildsDir, appFolderName(o.app));
  // a build begun with `--settings` or `--model` keeps them: a bare `resume` must not move a free build to a paid vendor
  const kept = join(paths.state, 'settings-overlay.yaml');
  const overlayFile = o.settingsFile ?? (existsSync(kept) ? kept : undefined);
  const config = loadConfig({ env: o.env, ...(overlayFile ? { overlayFile } : {}), ...(o.model ? { model: o.model } : {}) });
  const parts = await makeParts({ config, paths, env: o.env, clock: systemClock, practice: o.practice, maxRunMicroUsd: o.maxRunMicroUsd, tell: o.tell });
  const { state, conductor, runner, trials, gate, processes, lock } = parts;
  const pages: { stop(): Promise<void> }[] = [];
  let closing: Promise<void> | null = null;
  return {
    config, paths, state, conductor, parts,
    async keepSettings() {
      if (o.model || (o.settingsFile && o.settingsFile !== kept)) await writeAtomic(kept, keptSettings(overlayFile, o.model));
    },
    async web(port, o = {}) {
      const dist = o.studio ? await prepareStudio({ log: o.log }) : null;
      const page = await createWeb({
        paths, config, state, conductor, processes, port, checks: parts.checks, models: parts.models, phone: parts.phone,
        ...(dist ? { mount: (app, { token }) => mountStudio(app, { paths, state, token, dist }) } : {}),
      });
      pages.push(page);
      return page;
    },
    intake: (book, options = {}) => (typeof book === 'string' ? checkBook(parts, book, options) : checkBook(parts, book.bookDir, book)),
    close() {
      closing ??= closeInOrder([
        { name: 'page', run: () => Promise.all(pages.map((page) => page.stop())) },
        { name: 'conductor', run: () => conductor.end() },
        { name: 'workers', run: () => runner.stopAll() },
        { name: 'plug-ins', run: () => parts.plugins.close() },
        { name: 'preview', run: () => gate.stopPreview() },
        { name: 'trials', run: () => trials.closeAll() },
        { name: 'processes', run: () => processes.killAll() },
        { name: 'state', run: () => state.flush() },
        { name: 'lock', run: () => lock.release() },
      ]);
      return closing;
    },
  };
}
