/** What the page may ask for: the shape of every action, and "the same action ID acts once" (design 8.1). */
import { z } from 'zod';
import type { Conductor, UserAction } from '../contracts/index.ts';
import { messageOf, redact } from '../core/index.ts';

const id = z.string().min(1).max(80).regex(/^[A-Za-z0-9_.:-]+$/);
const text = z.string().trim().min(1).max(4000);
const data = z.enum(['keep', 'that-day']);

export const userAction = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('pause') }),
  z.strictObject({ do: z.literal('resume') }),
  z.strictObject({ do: z.literal('stop') }),
  z.strictObject({ do: z.literal('approve'), what: z.enum(['examples', 'preview1', 'preview2']) }),
  z.strictObject({ do: z.literal('build-backend') }),
  z.strictObject({ do: z.literal('answer'), question: id, text }),
  z.strictObject({ do: z.literal('wish'), text, screen: id.optional(), element: z.string().max(200).optional() }),
  z.strictObject({ do: z.literal('retry'), task: id }),
  z.strictObject({ do: z.literal('placeholder'), task: id }),
  z.strictObject({ do: z.literal('cancel'), task: id }),
  z.strictObject({ do: z.literal('restore'), version: z.string().regex(/^v\d{1,6}$/), data }),
  z.strictObject({ do: z.literal('raise-budget'), build: z.number().int().positive().max(10_000_000_000) }),
]);

/** What the page does itself, without asking the conductor: the phone, and the answer to a change of looks. */
const pageAction = z.discriminatedUnion('do', [
  z.strictObject({ do: z.literal('phone'), on: z.boolean() }),
  z.strictObject({ do: z.literal('phone-test'), platform: z.enum(['ios', 'android']) }),
  z.strictObject({ do: z.literal('keep'), change: id }),
  z.strictObject({ do: z.literal('undo'), change: id }),
]);
export type PageAction = z.infer<typeof pageAction>;
const isPage = (action: UserAction | PageAction): action is PageAction => ['phone', 'phone-test', 'keep', 'undo'].includes(action.do);

const envelope = z.strictObject({ actionId: id.optional(), action: z.discriminatedUnion('do', [...userAction.options, ...pageAction.options]) });
export type ActAnswer = { ok: boolean; say: string };

/** A resume before the conductor started, or after a stop, only takes effect with `start`; while it runs `start` does nothing. */
export function createActions(conductor: Conductor, onProblem: (error: unknown) => void = () => {}, own?: (action: PageAction) => Promise<ActAnswer>) {
  const seen = new Map<string, Promise<ActAnswer>>(); // a double click gets the first answer again
  const run = async (action: UserAction | PageAction): Promise<ActAnswer> => {
    try {
      if (isPage(action) && !own) return { ok: false, say: 'This cannot be done on this page.' };
      const answer = isPage(action) ? await own!(action) : await conductor.act(action);
      if (action.do === 'resume' && answer.ok) conductor.start().catch(onProblem);
      return { ok: answer.ok, say: redact(answer.say) };
    } catch (error) {
      return { ok: false, say: redact(messageOf(error)) };
    }
  };
  return async (body: unknown): Promise<{ status: 200 | 400; answer: ActAnswer }> => {
    const parsed = envelope.safeParse(body);
    if (!parsed.success) {
      const where = parsed.error.issues[0];
      return { status: 400, answer: { ok: false, say: `This action is not understood (${where?.path.join('.') || 'body'}: ${where?.message ?? 'wrong shape'}).` } };
    }
    const { actionId } = parsed.data;
    const action = parsed.data.action as UserAction | PageAction;
    if (!actionId) return { status: 200, answer: await run(action) };
    let answer = seen.get(actionId);
    if (!answer) {
      answer = run(action);
      seen.set(actionId, answer);
      if (seen.size > 500) seen.delete(seen.keys().next().value!);
    }
    return { status: 200, answer: await answer };
  };
}
