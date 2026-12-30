/** `report <app>`: the honest preview report (design 7.22). */
import type { AppModelStore, CheckService } from '../../contracts/index.ts';
import { checklistRows } from '../../web/book-lines.ts';
import { honestReport, reportText } from '../../web/report.ts';
import type { HonestReport } from '../../web/report.ts';
import type { CliContext } from '../context.ts';
import { EXIT } from '../exit.ts';
import { savedSnapshot } from '../saved-snapshot.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

export async function report(ctx: CliContext, o: { app: string }): Promise<number> {
  await mustExist(ctx, o.app);
  const running = await findRunning(ctx.buildsDir, o.app);
  if (running) {
    ctx.out(reportText(await running.get<HonestReport>('/api/report')));
    return EXIT.ok;
  }
  return withApp(ctx, o.app, async (harness) => {
    const snapshot = await savedSnapshot(harness);
    const { parts } = harness as { parts?: { checks: CheckService; models: AppModelStore } }; // the composed harness has them
    const book = await checklistRows({ paths: harness.paths, checks: parts?.checks, models: parts?.models });
    ctx.out(reportText(honestReport({ ...harness, ...book, conductor: { snapshot: () => snapshot } })));
    return EXIT.ok;
  });
}
