/**
 * Phase 1 by hand: a book folder in, an app skeleton out (design 2.9), with no conductor and no model.
 *   node scripts/skeleton.ts <book folder> <target folder>
 * Steps: intake, app model, template copied, model saved, generate, seed, libraries linked.
 */
import { cp, mkdir, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { createAppModelStore } from '../src/app-model/index.ts';
import { loadConfig } from '../src/config/index.ts';
import type { AppModel, BuildPaths, IntakeReport } from '../src/contracts/index.ts';
import { buildPaths, exists, HARNESS_ROOT, HarnessError, messageOf } from '../src/core/index.ts';
import { createGenerators } from '../src/generators/index.ts';
import { runIntake } from '../src/intake/index.ts';

/** Never copied from the template: libraries are linked, the rest is made again. */
const NOT_COPIED = new Set(['node_modules', '.out', '.expo', '.git', 'dist', 'playwright-report', 'test-results']);

const MADE_HERE = '.skeleton';

export interface SkeletonResult {
  appDir: string;
  paths: BuildPaths;
  model: AppModel;
  report: IntakeReport;
  generated: string[]; // paths in the manifest
  seeded: string[];
  ms: Record<string, number>;
}

export async function makeSkeleton(bookDir: string, target: string, o: { say?: (line: string) => void } = {}): Promise<SkeletonResult> {
  const say = o.say ?? (() => {});
  const ms: Record<string, number> = {};
  const step = async <T>(name: string, job: () => Promise<T>): Promise<T> => {
    const from = performance.now();
    try {
      return await job();
    } catch (error) {
      throw new HarnessError('skeleton', `Step "${name}" failed: ${messageOf(error)}`, { step: name, cause: error });
    } finally {
      ms[name] = Math.round(performance.now() - from);
      say(`${name}: ${ms[name]} ms`);
    }
  };

  const appDir = resolve(target);
  const paths = { ...buildPaths(dirname(appDir), `${basename(appDir)}-harness`), live: appDir }; // caches and logs stay outside the app
  await emptyTarget(appDir);

  const config = await step('config', async () => loadConfig());
  const intake = await step('intake', () => runIntake({
    bookDir: resolve(bookDir), paths, config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true,
  }));
  if (!intake.model) {
    throw new HarnessError('blocked', `The book is blocked: ${intake.report.blockers.map((b) => `${b.id} ${b.say}`).join('; ')}`);
  }
  const model = intake.model;

  await step('template', () => copyTemplate(paths.template, appDir));
  await step('book', () => cp(resolve(bookDir), join(appDir, 'spec'), { recursive: true }));
  await step('model', () => createAppModelStore().save(appDir, model));
  const generators = createGenerators();
  const manifest = await step('generate', () => generators.generate(model, appDir));
  const seeded = await step('seed', () => generators.seed(model, appDir));
  await step('libraries', () => linkLibraries(paths.libraries, appDir));

  return { appDir, paths, model, report: intake.report, generated: Object.keys(manifest.files), seeded, ms };
}

/** Empties only a folder that is empty already or was made here before: a wrong argument must not delete work. */
async function emptyTarget(appDir: string): Promise<void> {
  const before = await readdir(appDir).catch((): string[] => []);
  if (before.length > 0 && !before.includes(MADE_HERE)) {
    throw new HarnessError('not_empty', `${appDir} is not empty and was not made by this script. Name another folder.`);
  }
  await rm(appDir, { recursive: true, force: true });
  await mkdir(appDir, { recursive: true });
  await writeFile(join(appDir, MADE_HERE), '');
}

async function copyTemplate(template: string, appDir: string): Promise<void> {
  for (const name of await readdir(template)) {
    if (NOT_COPIED.has(name)) continue;
    await cp(join(template, name), join(appDir, name), { recursive: true, filter: (from) => !NOT_COPIED.has(basename(from)) });
  }
}

async function linkLibraries(libraries: string, appDir: string): Promise<void> {
  if (!(await exists(libraries))) throw new HarnessError('libraries', `No libraries in ${libraries}. Run "pnpm install" in harness/template.`);
  await symlink(libraries, join(appDir, 'node_modules'), 'dir');
}

export function countsOf(model: AppModel): Record<string, number> {
  const size = (o: object) => Object.keys(o).length;
  const screens = Object.values(model.screens);
  const sum = (of: (s: (typeof screens)[number]) => object) => screens.reduce((n, s) => n + size(of(s)), 0);
  return {
    screens: screens.length, parts: sum((s) => s.parts), inputs: sum((s) => s.inputs), actions: sum((s) => s.actions),
    tests: sum((s) => s.tests), things: size(model.things), calls: size(model.calls), shared: size(model.shared),
    rules: size(model.rules), journeys: size(model.journeys), messages: size(model.messages), phone: size(model.phone),
    components: size(model.components), words: Object.values(model.words).reduce((n, w) => n + size(w), 0),
    demo_rows: model.demo.rows.length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
  const [bookDir, target] = process.argv.slice(2);
  if (!bookDir || !target || resolve(target).startsWith(join(HARNESS_ROOT, 'template'))) {
    console.error('Use: node scripts/skeleton.ts <book folder> <target folder: new, or made by this script before>');
    process.exit(2);
  }
  try {
    const made = await makeSkeleton(bookDir, target, { say: (line) => console.log(line) });
    console.log(Object.entries(countsOf(made.model)).map(([k, v]) => `${k} ${v}`).join(', '));
    console.log(`intake: ${made.report.result}, ${made.report.blockers.length} blockers, ${made.report.warnings.length} warnings`);
    console.log(`files: ${made.generated.length} generated, ${made.seeded.length} seeded`);
    console.log(`app: ${made.appDir}`);
  } catch (error) {
    console.error(messageOf(error));
    if (error instanceof HarnessError && error.detail['cause'] instanceof Error) console.error(error.detail['cause'].stack);
    process.exit(1);
  }
}
