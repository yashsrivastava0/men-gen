/** `wish <app> "<text>"` and `restore <app> <version>`: one action, on the running harness or on a fresh one. */
import type { UserAction } from '../../contracts/index.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';
import { questionLine } from './status.ts';

async function actOn(ctx: CliContext, app: string, action: UserAction): Promise<number> {
  await mustExist(ctx, app);
  const running = await findRunning(ctx.buildsDir, app);
  if (running) {
    const answer = await running.act(action);
    ctx.out(plain(answer.say));
    return answer.ok ? EXIT.ok : EXIT.refused;
  }
  return withApp(ctx, app, async (harness) => {
    ctx.out(modeLine(harness.config));
    const code = await drive(ctx, harness, { web: false, port: null, yes: false, first: action });
    if (code === EXIT.refused || code === EXIT.broke || action.do !== 'wish') return code === EXIT.waits ? EXIT.ok : code;
    const change = harness.conductor.snapshot().changes.at(-1);
    const asked = change && harness.conductor.snapshot().questions.find((q) => q.answer === null && q.id.includes(change.id));
    if (asked) ctx.out(`${questionLine(asked)}\nTo answer: answer ${app} "<one of these, or its number>" --question ${asked.id}`);
    else if (change) ctx.out(plain(change.say));
    return change?.status === 'done' ? EXIT.ok : code;
  });
}

export const wish = (ctx: CliContext, o: { app: string; text: string }) => actOn(ctx, o.app, { do: 'wish', text: o.text });

export const restore = (ctx: CliContext, o: { app: string; version: string; data: 'keep' | 'that-day' }) =>
  actOn(ctx, o.app, { do: 'restore', version: o.version, data: o.data });
