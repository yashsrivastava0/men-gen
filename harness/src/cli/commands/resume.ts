/** `resume <app>`: goes on from what is saved. */
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { withApp } from '../with-app.ts';
import { findRunning } from '../running.ts';
import { moneyLines } from '../money-lines.ts';

export async function resume(ctx: CliContext, o: { app: string; web: boolean; port: number | null; yes: boolean; allowUnverifiedHash: boolean; moveOver?: boolean }): Promise<number> {
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) {
    const answer = await running.act({ do: 'resume' });
    ctx.out(`${answer.say} It already runs: ${running.url}`);
    return answer.ok ? EXIT.ok : EXIT.waits;
  }
  return withApp(ctx, o.app, async (harness) => {
    ctx.out(modeLine(harness.config));
    for (const line of await moneyLines(harness.config, null)) ctx.out(line);
    if (o.allowUnverifiedHash) harness.config.settings.intake.allow_unverified_hash = true;
    return drive(ctx, harness, { web: o.web, port: o.port, yes: o.yes, resume: true, ...(o.moveOver ? { moveOver: true } : {}) });
  });
}
