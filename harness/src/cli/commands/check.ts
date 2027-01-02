/** `check <book folder>`: phase 0 only, in a folder that is thrown away afterwards. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bookAppName, bookFolder } from '../../compose/build-options.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { EXIT } from '../exit.ts';
import { intakeLines } from '../intake-text.ts';
import { plain } from '../live-lines.ts';

export async function check(ctx: CliContext, o: { book: string; country: string | null; currency: string | null; allowUnverifiedHash: boolean }): Promise<number> {
  const bookDir = await bookFolder(resolve(o.book));
  ctx.out(`Checking ${plain(await bookAppName(bookDir))}`);
  const buildsDir = await mkdtemp(join(tmpdir(), 'harness-check-'));
  try {
    const harness = await ctx.compose({ buildsDir, app: 'check', env: ctx.env });
    try {
      ctx.out(modeLine(harness.config));
      const { report } = await harness.intake({ bookDir, answers: { country: o.country, currency: o.currency }, allowUnverifiedHash: o.allowUnverifiedHash });
      for (const line of intakeLines(report)) ctx.out(line);
      if (report.result === 'ready') ctx.out('\nTo build it: the same command with "build" in place of "check".');
      return report.result === 'ready' ? EXIT.ok : EXIT.blocked;
    } finally {
      await harness.close();
    }
  } finally {
    await rm(buildsDir, { recursive: true, force: true });
  }
}
