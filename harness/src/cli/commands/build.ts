/** `build <book folder>`: checks the book, makes the build folder and runs until it is finished or waits for a person. */
import { join, resolve } from 'node:path';
import { bookFolder, buildOptions } from '../../compose/build-options.ts';
import { exists, HarnessError, newId, writeAtomic } from '../../core/index.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { intakeLines } from '../intake-text.ts';
import { moneyLines } from '../money-lines.ts';
import { usePorts } from '../ports.ts';

export interface BuildCommand {
  book: string;
  name?: string;
  country: string | null;
  currency: string | null;
  allowUnverifiedHash: boolean;
  web: boolean;
  port: number | null;
  yes: boolean;
  inputs?: string; // the user's own pictures, taste rules and assets (design 2.1)
  studio?: boolean; // the `studio` command: its page, opened in the browser
}

export async function build(ctx: CliContext, o: BuildCommand): Promise<number> {
  const bookDir = await bookFolder(resolve(o.book));
  const { app, name } = await buildOptions(ctx.buildsDir, bookDir, o.name);
  const harness = await ctx.compose({ buildsDir: ctx.buildsDir, app, env: ctx.env });
  try {
    ctx.out(`Build ${app} in ${harness.paths.root}`);
    ctx.out(modeLine(harness.config));
    if (harness.state.hasBuild()) throw new HarnessError('name_taken', `A build named "${app}" exists. Use: resume ${app}`);
    await harness.keepSettings?.();
    // the conductor reads the book again in its own phase 0, with the settings
    if (o.allowUnverifiedHash) harness.config.settings.intake.allow_unverified_hash = true;
    const answers = { country: o.country, currency: o.currency };
    await usePorts(ctx, harness, o.port); // before the book is checked: a taken port is no reason to stop
    // intake copies them into the build folder, which is what every later step reads
    const inputs = o.inputs ? { inputsDir: resolve(o.inputs) } : {};
    const { report, bookHash } = await harness.intake({ bookDir, answers, allowUnverifiedHash: o.allowUnverifiedHash, ...inputs });
    const reportFile = join(harness.paths.state, 'intake-report.json');
    if (!(await exists(reportFile))) await writeAtomic(reportFile, `${JSON.stringify(report, null, 2)}\n`);
    for (const line of intakeLines(report)) ctx.out(line);
    const used = report.info.find((i) => i.id === 'inputs'); // which pictures and taste rules this build got
    if (used) ctx.out(used.say);
    if (report.result === 'blocked') return EXIT.blocked;
    for (const line of await moneyLines(harness.config, report.estimate.cost_micro_usd)) ctx.out(line);
    if (!harness.state.hasBuild()) {
      const now = new Date().toISOString();
      await harness.state.saveBuild({
        id: newId('bld'), app, name, phase: '0', status: 'running', paused_because: null, book_dir: bookDir, book_hash: bookHash,
        app_version: 'v0', shared_revision: 0, answers, approvals: { examples: null, preview1: null, preview2: null }, store: 'memory',
        versions: { harness: '0.1.0', runtime: '0.1.0', template: '0.1.0', node: process.versions.node }, created: now, updated: now,
      });
    }
    return await drive(ctx, harness, { web: o.web, port: o.port, yes: o.yes, ...(o.studio ? { studio: true, show: true } : {}) });
  } finally {
    await harness.close();
  }
}
