// Runs the harness's own intake on book folders: node book_intake.mjs <work folder> <run folder>...
// Prints {"<run folder>": ["B10: <place>", ...]}: what would stop the build, each place once. The computer is a made-up one.
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const HARNESS = resolve(import.meta.dirname, '../../harness');
const { createAppModelStore } = await import(`${HARNESS}/src/app-model/index.ts`);
const { buildPaths } = await import(`${HARNESS}/src/core/index.ts`);
const { runIntake } = await import(`${HARNESS}/src/intake/index.ts`);
const { config, machine } = await import(`${HARNESS}/tests/unit/intake/fakes.ts`);

const [work, ...runs] = process.argv.slice(2);
const out = {};
for (const [n, run] of runs.entries()) {
  const paths = buildPaths(join(work, `build-${n}`), 'app');
  mkdirSync(paths.state, { recursive: true });
  const { report, model } = await runIntake({ bookDir: join(run, 'book'), paths, config, answers: { country: 'IN', currency: 'INR' } }, machine, createAppModelStore().check);
  out[run] = report.blockers.flatMap((b) => (b.places ?? [b.say]).map((p) => `${b.id}: ${p}`));
  if (!model && !out[run].length) out[run].push('no app model was made');
}
process.stdout.write(JSON.stringify(out));
