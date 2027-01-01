/** One question, one answer, no tools: comparing a test with the book, a sentence for the user. */
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEventStream, Model, Tool, TranscriptContext, UserMessage } from '@earendil-works/pi-ai';
import type { CallIdentity, Clock, JobName, ModelPort, Picture, ResolvedModel } from '../contracts/index.ts';
import { HarnessError } from '../core/index.ts';
import type { PortOptions } from './stream.ts';
import { otherModelHelps } from './sort.ts';
import { searchOf } from './vendors.ts';

type Fn = (model: Model<Api>, context: TranscriptContext, options?: PortOptions) => AssistantMessageEventStream;

export async function askOnce(port: Pick<ModelPort, 'streamFor'>, model: ResolvedModel, who: CallIdentity, prompt: { system: string; user: string; pictures?: Picture[] }, tools: Tool[] = [], options?: PortOptions): Promise<AssistantMessage> {
  const pi = port.streamFor(model, who);
  const user: UserMessage = {
    role: 'user', timestamp: 0,
    content: [{ type: 'text', text: prompt.user }, ...(prompt.pictures ?? []).map((p) => ({ type: 'image' as const, data: p.base64, mimeType: p.mime }))],
  };
  return (pi.streamFn as Fn)(pi.model as Model<Api>, normalizeContext({ systemPrompt: prompt.system, messages: [user], tools }), options).result();
}

export async function ask(
  port: Pick<ModelPort, 'streamFor' | 'resolve' | 'sort' | 'waitBeforeRetry' | 'plainWords'>, clock: Clock, costOfTask: () => number,
  job: JobName, who: Omit<CallIdentity, 'job'>, prompt: { system: string; user: string; pictures?: Picture[] }, options?: PortOptions,
): Promise<{ text: string; cost_micro_usd: number }> {
  const before = costOfTask();
  const main = port.resolve(job);
  const other = port.resolve(job, { backup: true });
  let plain: string | null = null;
  let last = 'no model of this job has a web search';
  const models = other.record.id === main.record.id ? [main] : [main, other];
  let helps = true; // a key or an account that fails for one model fails for the vendor's other models too
  for (const model of models.filter((m) => !options?.search || searchOf(m.record.vendor))) {
    if (model !== main && !helps && model.record.vendor === main.record.vendor) break;
    for (let attempt = 1; ; attempt += 1) {
      const reply = await askOnce(port, model, { ...who, job }, prompt, [], options);
      if (reply.stopReason !== 'error' && reply.stopReason !== 'aborted') {
        const text = reply.content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n').trim();
        if (text) return { text, cost_micro_usd: costOfTask() - before };
        reply.errorMessage = 'the answer was empty';
      }
      last = reply.errorMessage ?? 'no answer';
      const problem = port.sort(reply);
      if (problem === 'budget') throw new HarnessError('budget', last);
      const wait = port.waitBeforeRetry(problem, attempt, last);
      helps = otherModelHelps(problem, last);
      plain = port.plainWords?.(problem, last) ?? null;
      if (wait === null) break;
      await clock.sleep(wait);
    }
  }
  throw new HarnessError('model', `The model did not answer the question for ${job}: ${plain ? `${plain} (${last})` : last}`);
}
