/** Runs a build until it is finished, stopped or waits for a person; with the page open it goes on after each click. */
import { setTimeout } from 'node:timers';
import type { BuildSnapshot, UserAction } from '../contracts/index.ts';
import type { CliContext, Harness } from './context.ts';
import { EXIT } from './exit.ts';
import { unprovenLines } from './commands/status.ts';
import { createInterrupt } from './interrupt.ts';
import { followLines, plain } from './live-lines.ts';
import { nextSteps, plainFault } from './next-step.ts';
import { usePorts } from './ports.ts';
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
  /** serve Studio too, give its address, and keep it open when the build breaks */
  studio?: boolean;
  /** one thing to do as soon as the build has been recovered; its refusal ends the command */
  first?: UserAction;
}

/** The app can be used now: what nobody proved is said with it. */
const atAnEnd = (s: BuildSnapshot): boolean => s.build.status === 'finished' || s.build.phase.startsWith('preview');

const CUT_AFTER_MS = 3000; // a short check may end by itself

const SAME_ANSWER_MAX = 2; // "try again" may not go round for ever without a person

/**
 * What `--answers yes` says next. The first option of a question is the recommended one, for an approval the yes. A change
 * on hold waits for a person: its first option tries the same work again, which costs money and may fail the same way.
 * `left`: questions that came back too often; they stay open for a person while the other work goes on.
 */
export function nextYes(s: BuildSnapshot, left: ReadonlySet<string> = new Set(), given: ReadonlyMap<string, number> = new Map()): UserAction | null {
  const question = s.questions.find((q) => q.answer === null && q.options.length > 0 && !q.id.startsWith('held:') && !left.has(q.id));
  if (question) {
    const yes: UserAction = { do: 'answer', question: question.id, text: question.options[0]! };
    // tried again once and it stopped again: the app goes on with a placeholder there
    const leave = question.options[0] === 'Try again' && given.get(yesAbout(s, yes)) ? question.options.find((o) => o === 'Leave a placeholder') : undefined;
    return leave ? { ...yes, text: leave } : yes;
  }
  if (s.build.phase === '6' && s.build.store === 'memory' && s.build.status === 'needs_user') return { do: 'build-backend' };
  return null;
}

/** The next question that is still open, without the steps that a yes starts by itself. */
export function nextOpen(s: BuildSnapshot, left: ReadonlySet<string> = new Set(), given: ReadonlyMap<string, number> = new Map()): UserAction | null {
  const next = nextYes(s, left, given);
  return next?.do === 'answer' ? next : null;
}

/**
 * What a yes is counted against. A task tried again is a new task with a new question, so it is known by its title:
 * counted by the question's ID, "try again" would go round until the money is gone.
 */
export function yesAbout(s: BuildSnapshot, yes: UserAction): string {
  if (yes.do !== 'answer') return yes.do;
  const task = s.questions.find((q) => q.id === yes.question)?.task;
  const title = s.tasks.find((t) => t.id === task)?.title;
  return title ? `task ${title}` : yes.question.split(':').slice(0, 2).join(':'); // `job:<key>:<times>`
}

export function exitOf(s: BuildSnapshot): number {
  if (s.build.status === 'finished') return EXIT.ok;
  if (s.build.status === 'failed') return EXIT.broke;
  if (s.build.status === 'paused' || s.build.status === 'stopped' || s.build.status === 'stopping') return EXIT.paused;
  return EXIT.waits;
}

const mark = (s: BuildSnapshot) => JSON.stringify([s.build.phase, s.build.status, s.questions.map((q) => q.answer), s.changes.length, s.tasks.map((t) => t.status)]);

export async function drive(ctx: CliContext, harness: Harness, o: DriveOptions): Promise<number> {
  const code = await follow(ctx, harness, o);
  if (code !== EXIT.refused) for (const line of nextSteps(harness.conductor.snapshot(), harness.config)) ctx.out(line);
  return code;
}

async function follow(ctx: CliContext, harness: Harness, o: DriveOptions): Promise<number> {
  const { conductor, state } = harness;
  const pagePort = await usePorts(ctx, harness, o.port); // also without a page: the preview needs its own
  let moving = false;
  const stopLines = followLines(state, (line) => { if (!moving) ctx.out(line); }, (phase) => conductor.snapshot().phases.find((p) => p.phase === phase)?.name ?? '');
  let halt = false;
  let waiting = false;
  let wake = () => {};
  let ended = false;
  /** After Ctrl+C nobody waits minutes for the tests of the whole app: they are made again after `resume`. What workers do is waited for. */
  const cutChecks = async (): Promise<void> => {
    for (let since = Date.now(); !ended; await new Promise((resolve) => setTimeout(resolve, 250))) {
      if (!conductor.onlyChecks()) since = Date.now();
      else if (Date.now() - since >= CUT_AFTER_MS) {
        await state.flush();
        for (const line of nextSteps(conductor.snapshot(), harness.config)) ctx.out(line);
        return ctx.exitNow(EXIT.paused); // and not `close`: what fails because its app server went away would be written down as a fault
      }
    }
  };
  const offInterrupt = ctx.onInterrupt(createInterrupt({
    say: ctx.err,
    pause: async () => {
      halt = true;
      if (!waiting) await conductor.act({ do: 'pause' }); // while it waits for a person there is nothing to pause
      wake();
      if (!waiting) await cutChecks();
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
  const left = new Set<string>();
  let fault: string | null = null; // Studio only: why the builder broke
  const exit = () => (fault ? EXIT.broke : exitOf(conductor.snapshot()));
  try {
    if (o.web) {
      page = await harness.web(pagePort, o.studio ? { studio: true, log: ctx.out } : undefined);
      forget = await notePage(harness.paths, page.url);
    }
    const address = page && o.studio ? `${page.url}/studio` : page?.url;
    if (address) {
      ctx.out(`${o.studio ? 'Studio' : 'Page'}: ${address}`);
      if (o.show) await ctx.openUrl(address);
    }
    if (halt) return EXIT.paused; // Ctrl+C while the page was being prepared
    if (o.moveOver) ctx.out('Moving this build over to the builder of today. The checks take about a minute.');
    moving = o.moveOver === true; // on the way everything is blocked and freed again: lines nobody needs
    const moved = moving ? await conductor.act({ do: 'move-over' }).finally(() => { moving = false; }) : null;
    if (moved) ctx.out(plain(moved.say));
    if (o.resume) {
      const said = await conductor.act({ do: 'resume' });
      if (!moved) ctx.out(plain(said.say)); // after a move-over it could only say "already running", or the refusal again
    }
    for (;;) {
      try {
        await conductor.start(); // comes back when nothing runs any more
        fault = null;
      } catch (error) {
        if (!o.studio || !page) throw error;
        const why = plainFault(error);
        if (why !== fault) ctx.err(`The harness stopped: ${why}`);
        fault = why; // the files, the log and the faults can still be read
      }
      const s = conductor.snapshot();
      if (halt) return exit();
      if (first) {
        // a stopped build has let go of its lock: it would only answer that the builder is not running
        if (s.build.status === 'stopped') {
          ctx.out(`This build is stopped. Go on with it first: resume ${s.build.app}`);
          return EXIT.refused;
        }
        const answer = await conductor.act(first);
        first = null;
        ctx.out(plain(answer.say));
        if (!answer.ok) return EXIT.refused;
        continue;
      }
      let yes = o.yes ? nextYes(s, left, given) : null;
      if (yes) {
        let answered = false;
        // every open question is answered before work goes on: what follows the answers then runs side by side
        while (yes) {
          const about = yesAbout(conductor.snapshot(), yes);
          given.set(about, (given.get(about) ?? 0) + 1);
          if (given.get(about)! > SAME_ANSWER_MAX) {
            ctx.out('The same question came back again. A person has to look.');
            if (yes.do !== 'answer') return EXIT.waits;
            left.add(yes.question);
            yes = nextOpen(conductor.snapshot(), left, given);
            continue;
          }
          const answer = await conductor.act(yes);
          ctx.out(`Answered for you: ${yes.do === 'answer' ? plain(yes.text) : 'build the backend'}. ${plain(answer.say)}`);
          if (!answer.ok) return EXIT.waits;
          answered = true;
          yes = yes.do === 'answer' ? nextOpen(conductor.snapshot(), left, given) : null;
        }
        if (!answered) return EXIT.waits; // only questions for a person are left
        continue;
      }
      if (!fault && atAnEnd(s)) unprovenLines(s).forEach((line) => ctx.out(line)); // before any word that it is finished
      if (!page || o.yes) return exitOf(s);
      const stays = fault ? 'The build broke. Studio stays open' : s.build.status === 'finished' ? 'Finished. The page stays open' : 'Waiting for you on the page';
      ctx.out(`${stays}: ${address}  (Ctrl+C closes it)`);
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
      if (halt) return exit();
    }
  } catch (error) {
    ctx.err(`The harness stopped: ${plainFault(error)}`);
    return EXIT.broke;
  } finally {
    ended = true;
    stopLines();
    offInterrupt();
    await forget();
    await page?.stop();
    await state.flush();
  }
}
