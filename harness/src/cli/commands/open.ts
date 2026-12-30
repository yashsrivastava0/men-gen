/** `open <app>`: opens the page of a build. A build that was interrupted stays paused until Resume is pressed. */
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { findRunning, servesStudio } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

export async function open(ctx: CliContext, o: { app: string; port: number | null; studio?: boolean; allowUnverifiedHash?: boolean }): Promise<number> {
  await mustExist(ctx, o.app);
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) {
    if (o.studio && !(await servesStudio(running.url))) {
      ctx.out(`"${o.app}" already runs without Studio. Its page is ${running.url}. Stop it (Ctrl+C in its terminal), then start studio again.`);
      return EXIT.refused;
    }
    const address = o.studio ? `${running.url}/studio` : running.url;
    ctx.out(`${o.studio ? 'Studio' : 'Page'}: ${address}`);
    await ctx.openUrl(address);
    return EXIT.ok;
  }
  return withApp(ctx, o.app, async (harness) => {
    if (o.allowUnverifiedHash) harness.config.settings.intake.allow_unverified_hash = true;
    ctx.out(modeLine(harness.config));
    return drive(ctx, harness, { web: true, port: o.port, yes: false, show: true, ...(o.studio ? { studio: true } : {}) });
  });
}
