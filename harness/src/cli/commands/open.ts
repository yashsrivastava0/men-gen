/** `open <app>`: opens the page of a build. A build that was interrupted stays paused until Resume is pressed. */
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

export async function open(ctx: CliContext, o: { app: string; port: number | null }): Promise<number> {
  await mustExist(ctx, o.app);
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) {
    ctx.out(`Page: ${running.url}`);
    await ctx.openUrl(running.url);
    return EXIT.ok;
  }
  return withApp(ctx, o.app, async (harness) => {
    ctx.out(modeLine(harness.config));
    return drive(ctx, harness, { web: true, port: o.port, yes: false, show: true });
  });
}
