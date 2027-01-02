/**
 * `approve`, `answer` and `backend`: what the page's buttons do. The build may be open in another process, then its page
 * is told; else it is opened here, and it goes on until it waits again. What to do is chosen from what is saved, before
 * any work runs: a yes is only for what a person could have seen.
 */
import type { BuildSnapshot, QuestionRecord, UserAction } from '../../contracts/index.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';
import { questionLine } from './status.ts';

type Choice = UserAction | { refuse: string };
export const CARDS = ['examples', 'preview1', 'preview2'] as const;
export type Card = (typeof CARDS)[number];
const NAMES: Record<Card, string> = { examples: 'The example screens', preview1: 'The first preview', preview2: 'The second preview' };
/** Cards where only an option does something: a loose text would use the card up and leave the build standing. */
const OPTIONS_ONLY = new Set(['preview1', 'preview2', 'held', 'hard-screen', 'placeholders', 'task', 'job']);

const cardOf = (id: string): Card | null => CARDS.find((c) => c === id.split(':')[0]) ?? null;

/** The questions that wait. A card shown again after a change is one question: its newest showing. */
function waiting(s: BuildSnapshot): QuestionRecord[] {
  const open = s.questions.filter((q) => q.answer === null);
  return open.filter((q, i) => cardOf(q.id) === null || !open.slice(i + 1).some((x) => cardOf(x.id) === cardOf(q.id)));
}

/** A yes is given only to what is being asked: the conductor would take an early one and never ask. */
function yesTo(s: BuildSnapshot, app: string, what: Card | null): Choice {
  const asked = waiting(s).flatMap((q) => cardOf(q.id) ?? []);
  const card = what ?? asked.at(-1);
  if (!card) return { refuse: s.build.phase === '6' ? `No card is open. To build the backend: backend ${app}` : `Nothing waits for your yes. See: status ${app}` };
  // "I want changes" closes the first preview's card, and its yes still stands
  if (!asked.includes(card) && !(card === 'preview1' && s.build.phase === '6')) return { refuse: `${NAMES[card]} ${card === 'examples' ? 'are' : 'is'} not waiting for your yes. See: status ${app}` };
  return card === 'preview1' ? { do: 'build-backend' } : { do: 'approve', what: card };
}

/** With several questions open, an answer in the words of an option belongs to the one question that offers it. A number does not, nor while a question takes any text. */
function onlyOneWith(open: QuestionRecord[], text: string): QuestionRecord | undefined {
  const fits = open.filter((q) => q.options.some((o) => o.toLowerCase() === text.toLowerCase()));
  return fits.length === 1 && open.every((q) => q.options.length) ? fits[0] : undefined;
}

function answerTo(s: BuildSnapshot, app: string, text: string, named: string | null): Choice {
  const open = waiting(s);
  const q = named ? open.findLast((x) => x.id === named || cardOf(x.id) === named) : open.length === 1 ? open[0] : onlyOneWith(open, text);
  if (!q) {
    if (!open.length) return { refuse: 'No question is open.' };
    const why = named ? `No open question is named "${plain(named)}".` : 'More than one question is open.';
    return { refuse: [`${why} Name one with --question:`, ...open.map(questionLine)].join('\n') };
  }
  const picked = q.options.find((o) => o.toLowerCase() === text.toLowerCase()) ?? (/^\d+$/.test(text) ? q.options[Number(text) - 1] : undefined);
  if (picked === undefined && q.options.length && OPTIONS_ONLY.has(q.id.split(':')[0]!)) {
    const wish = cardOf(q.id) ? ` To ask for a change: wish ${app} "<text>"` : '';
    return { refuse: `Answer with one of: ${q.options.map((o, i) => `${i + 1} ${plain(o)}`).join(', ')}.${wish}` };
  }
  return { do: 'answer', question: q.id, text: picked ?? text };
}

async function press(ctx: CliContext, app: string, choose: (s: BuildSnapshot) => Choice): Promise<number> {
  await mustExist(ctx, app);
  const running = await findRunning(ctx.buildsDir, app);
  if (running) {
    const action = choose((await running.get<{ snapshot: BuildSnapshot }>('/api/snapshot')).snapshot);
    if ('refuse' in action) {
      ctx.out(action.refuse);
      return EXIT.refused;
    }
    const answer = await running.act(action);
    ctx.out(plain(answer.say));
    return answer.ok ? EXIT.ok : EXIT.refused;
  }
  return withApp(ctx, app, async (harness) => {
    const action = choose(harness.conductor.snapshot());
    if ('refuse' in action) {
      ctx.out(action.refuse);
      return EXIT.refused;
    }
    ctx.out(modeLine(harness.config));
    const code = await drive(ctx, harness, { web: false, port: null, yes: false, first: action });
    if (code !== EXIT.refused) for (const q of waiting(harness.conductor.snapshot())) ctx.out(questionLine(q));
    return code;
  });
}

export const approve = (ctx: CliContext, o: { app: string; what: Card | null }) => press(ctx, o.app, (s) => yesTo(s, o.app, o.what));
export const answer = (ctx: CliContext, o: { app: string; text: string; question: string | null }) => press(ctx, o.app, (s) => answerTo(s, o.app, o.text, o.question));
export const backend = (ctx: CliContext, o: { app: string }) =>
  press(ctx, o.app, (s) => (s.build.phase === 'preview1' || s.build.phase === '6' ? { do: 'build-backend' } : { refuse: 'The backend comes after the first preview.' }));
