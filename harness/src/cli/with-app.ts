/** Opens an existing build for one command and closes it again. */
import { join } from 'node:path';
import { appFolderName, usedNames } from '../compose/build-options.ts';
import { exists, HarnessError } from '../core/index.ts';
import type { CliContext, Harness } from './context.ts';

export async function withApp<T>(ctx: CliContext, app: string, job: (harness: Harness) => Promise<T>): Promise<T> {
  await mustExist(ctx, app);
  const harness = await ctx.compose({ buildsDir: ctx.buildsDir, app, env: ctx.env });
  try {
    if (!harness.state.hasBuild()) throw new HarnessError('not_found', `The build "${app}" was never started. Use: build <book folder> --name ${app}`);
    await harness.keepSettings?.();
    return await job(harness);
  } finally {
    await harness.close();
  }
}

export async function mustExist(ctx: CliContext, app: string): Promise<void> {
  if (await exists(join(ctx.buildsDir, appFolderName(app)))) return;
  const names = await usedNames(ctx.buildsDir);
  throw new HarnessError('not_found', `There is no build named "${app}" in ${ctx.buildsDir}. ${names.length ? `There are: ${names.join(', ')}.` : 'There are none yet.'}`);
}
