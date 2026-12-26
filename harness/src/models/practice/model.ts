/** The practice model: Pi's stream shape without a network, driven by a script (design 04.11, "the experiment"). */
import { createAssistantMessageEventStream } from '@earendil-works/pi-ai';
import type { AssistantMessage, AssistantMessageEventStream, Message, SimpleStreamOptions, TranscriptContext, Usage } from '@earendil-works/pi-ai';
import type { CallIdentity, Clock, JobName, RoleName } from '../../contracts/index.ts';
import { messageOf } from '../../core/index.ts';

export interface PracticeRequest {
  job: JobName;
  role: RoleName | null;
  task: string | null;
  conversation: string;
  turn: number; // 1 for the first reply of this conversation
  messages: Message[]; // everything the model would read, system first
  tools: { name: string; description: string; parameters: object }[];
}

export interface PracticeReply {
  text?: string;
  toolCalls?: { name: string; arguments: Record<string, unknown>; bad?: string }[]; // bad: arguments that do not parse
  usage?: Partial<Pick<Usage, 'input' | 'output' | 'cacheRead' | 'cacheWrite' | 'cacheWrite1h' | 'reasoning'>>;
  /** status 0 is a lost connection; cut: the stream breaks after its first words */
  error?: { status?: number; code?: string; message?: string; retryAfterS?: number; cut?: boolean };
  stopReason?: 'stop' | 'toolUse' | 'length';
  delayMs?: number; // before the first event
  silentMs?: number; // between the first words and the rest
}

export type PracticeScript = (request: PracticeRequest) => PracticeReply | Promise<PracticeReply>;

export interface PracticeModel {
  stream(who: CallIdentity, clock: Clock, model: { id: string; provider: string; api: string }, context: TranscriptContext, options: SimpleStreamOptions): AssistantMessageEventStream;
}

const tokensOf = (value: unknown): number => Math.ceil(JSON.stringify(value).length / 3.5);

export function createPracticeModel(script: PracticeScript): PracticeModel {
  const seen = new Map<string, number>(); // conversation -> tokens the cache already holds
  const fronts = new Set<string>();
  let calls = 0;
  return {
    stream(who, clock, model, context, options) {
      const stream = createAssistantMessageEventStream();
      const out: AssistantMessage = {
        role: 'assistant', content: [], api: model.api, provider: model.provider, model: model.id,
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
        stopReason: 'pending', timestamp: clock.now().getTime(),
      };
      const fail = (message: string): void => {
        out.stopReason = options.signal?.aborted ? 'aborted' : 'error';
        out.errorMessage = message;
        stream.push({ type: 'error', reason: out.stopReason, error: out });
        stream.end();
      };
      void (async () => {
        const system = context.messages[0]?.role === 'system' ? context.messages[0] : undefined;
        const reply = await script({
          job: who.job, role: who.role, task: who.task, conversation: who.conversation,
          turn: context.messages.filter((m) => m.role === 'assistant').length + 1,
          messages: context.messages, tools: system?.toolsAdded ?? [],
        });
        await clock.sleep(reply.delayMs ?? 0, options.signal);
        const e = reply.error;
        if (e && !e.cut) {
          const headers: Record<string, string> = e.retryAfterS === undefined ? {} : { 'retry-after': String(e.retryAfterS) };
          if (e.status) await options.onResponse?.({ status: e.status, headers }, model as never);
          return fail(e.status ? `${e.status} ${JSON.stringify({ type: 'error', error: { type: e.code ?? 'error', message: e.message ?? 'practice error' } })}` : (e.message ?? 'Connection error. (ECONNRESET)'));
        }
        const total = tokensOf(context.messages);
        const front = JSON.stringify(system ?? null);
        const known = seen.get(who.conversation) ?? (fronts.has(front) ? tokensOf(system) : 0);
        const read = Math.min(known, total);
        const input = Math.min(20, total - read);
        Object.assign(out.usage, { input, cacheRead: read, cacheWrite: total - read - input, output: 1 }, reply.usage ?? {});
        await options.onResponse?.({ status: 200, headers: {} }, model as never);
        stream.push({ type: 'start', partial: out });
        const say = reply.text ?? (e?.cut ? 'I will now' : '');
        if (say) {
          out.content.push({ type: 'text', text: '' });
          const i = out.content.length - 1;
          stream.push({ type: 'text_start', contentIndex: i, partial: out });
          for (const piece of say.match(/[\s\S]{1,400}/g) ?? []) {
            const block = out.content[i];
            if (block?.type === 'text') block.text += piece;
            stream.push({ type: 'text_delta', contentIndex: i, delta: piece, partial: out });
          }
          stream.push({ type: 'text_end', contentIndex: i, content: say, partial: out });
        }
        if (reply.silentMs) await clock.sleep(reply.silentMs, options.signal);
        if (e?.cut) return fail(e.message ?? 'Anthropic stream ended before message_stop');
        for (const call of reply.toolCalls ?? []) {
          calls += 1;
          const toolCall = {
            type: 'toolCall' as const, id: `call_${calls}`, name: call.name, arguments: call.arguments as never,
            ...(call.bad ? { argumentsError: call.bad } : {}),
          };
          out.content.push(toolCall);
          const i = out.content.length - 1;
          stream.push({ type: 'toolcall_start', contentIndex: i, partial: out });
          stream.push({ type: 'toolcall_end', contentIndex: i, toolCall, partial: out });
        }
        if (options.signal?.aborted) return fail('Request was aborted');
        if (reply.usage?.output === undefined) out.usage.output = Math.max(1, tokensOf(out.content));
        const u = out.usage;
        u.totalTokens = u.input + u.output + u.cacheRead + u.cacheWrite;
        seen.set(who.conversation, u.input + u.cacheRead + u.cacheWrite);
        fronts.add(front);
        const reason = reply.stopReason ?? (reply.toolCalls?.length ? 'toolUse' : 'stop');
        out.stopReason = reason;
        stream.push({ type: 'done', reason, message: out });
        stream.end();
      })().catch((error: unknown) => fail(options.signal?.aborted ? 'Request was aborted' : `error harness: the practice script failed: ${messageOf(error)}`));
      return stream;
    },
  };
}
