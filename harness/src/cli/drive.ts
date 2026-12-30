/** Runs a build until it is finished, stopped or waits for a person; with the page open it goes on after each click. */
import { setTimeout } from 'node:timers';
import type { BuildSnapshot, UserAction } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import type { CliContext, Harness } from './context.ts';
import { EXIT } from './exit.ts';
import { createInterrupt } from './interrupt.ts';
import { followLines, plain } from './live-lines.ts';
import { notePage } from './running.ts';

export interface DriveOptions {
  web: boolean;
  port: number | null;
  yes: boolean;
  resume?: boolean;
  /** go on although the builder or the book changed since the build began (design 4.14) */
  moveOver?: boolean;
  /** opens the page in the browser */
  show?: boolean;
  /** one thing to do as soon as the build has been recovered; its refusal ends the command */
  first?: UserAction;
}

const SAME_ANSWER_MAX = 2; // "try again" may not go round for ever without a person

/** What `--answers yes` says next. The first option of a question is the recommended one, for an approval the yes. */
export function nextYes(s: BuildSnapshot): UserAction | null {
  const question = s.questions.find((q) => q.answer === null && q.options.length > 0);
  if (question) return { do: 'answer', question: question.id, text: question.options[0]! };
  if (s.build.phase === '6' && s.build.store === 'memory' && s.build.status === 'needs_user') return { do: 'build-backend' };
  return null;
}

export function exitOf(s: BuildSnapshot): number {
  if (s.build.status === 'finished') return EXIT.ok;
  if (s.build.status === 'failed') return EXIT.broke;
  if (s.build.status === 'paused' || s.build.status === 'stopped' || s.build.status === 'stopping') return EXIT.paused;
  return EXIT.waits;
}

const mark = (s: BuildSnapshot) => JSON.stringify([s.build.phase, s.build.status, s.questions.map((q) => q.answer), s.changes.length, s.tasks.map((t) => t.status)]);

export async function drive(ctx: CliContext, harness: Harness, o: DriveOptions): Promise<number> {
  const { conductor, state } = harness;
  const stopLines = followLines(state, ctx.out, (phase) => conductor.snapshot().phases.find((p) => p.phase === phase)?.name ?? '');
  let halt = false;
  let waiting = false;
  let wake = () => {};
  const offInterrupt = ctx.onInterrupt(createInterrupt({
    say: ctx.err,
    pause: async () => {
      halt = true;
      if (!waiting) await conductor.act({ do: 'pause' }); // while it waits for a person there is nothing to pause
      wake();
    },
    stopNow: () => {
      const end = () => ctx.exitNow(EXIT.stopped);
      setTimeout(end, 5000).unref(); // a stop that hangs does not keep the terminal
      conductor.act({ do: 'stop' }).then(() => state.flush()).then(end, end);
    },
  }));
  let page: { url: string; stop(): Promise<void> } | null = null;
  let forget = async () => {};
  let first = o.first ?? null;
  const given = new Map<string, number>();
  try {
    if (o.web) {
      page = await harness.web(o.port ?? harness.config.settings.preview.port - 1);
      forget = await notePage(harness.paths, page.url);
      ctx.out(`Page: ${page.url}`);
      if (o.show) await ctx.openUrl(page.url);
    }
    if (o.moveOver) ctx.out(plain((await conductor.act({ do: 'move-over' })).say));
    if (o.resume) ctx.out(plain((await conductor.act({ do: 'resume' })).say));
    for (;;) {
      await conductor.start(); // comes back when nothing runs any more
      const s = conductor.snapshot();
      if (halt) return exitOf(s);
      if (first) {
        const answer = await conductor.act(first);
        first = null;
        ctx.out(plain(answer.say));
        if (!answer.ok) return EXIT.refused;
        continue;
      }
      const yes = o.yes ? nextYes(s) : null;
      if (yes) {
        const about = yes.do === 'answer' ? yes.question.split(':').slice(0, 2).join(':') : yes.do;
        given.set(about, (given.get(about) ?? 0) + 1);
        if (given.get(about)! > SAME_ANSWER_MAX) {
          ctx.out('The same question came back again. A person has to look.');
          return EXIT.waits;
        }
        const answer = await conductor.act(yes);
        ctx.out(`Answered for you: ${yes.do === 'answer' ? plain(yes.text) : 'build the backend'}. ${plain(answer.say)}`);
        if (!answer.ok) return EXIT.waits;
        continue;
      }
      if (!page || o.yes) return exitOf(s);
      ctx.out(`${s.build.status === 'finished' ? 'Finished. The page stays open' : 'Waiting for you on the page'}: ${page.url}  (Ctrl+C closes it)`);
      const before = mark(s);
      waiting = true;
      await new Promise<void>((resolve) => {
        const off = state.subscribe(() => {
          if (mark(conductor.snapshot()) !== before) wake();
        });
        wake = () => {
          off();
          resolve();
        };
        if (halt || mark(conductor.snapshot()) !== before) wake();
      });
      waiting = false;
      if (halt) return exitOf(conductor.snapshot());
    }
  } catch (error) {
    ctx.err(`The harness stopped: ${plain(messageOf(error))}`);
    return EXIT.broke;
  } finally {
    stopLines();
    offInterrupt();
    await forget();
    await page?.stop();
    await state.flush();
  }
}
