/** Pi's StreamFn for one conversation: breaker, limiter, money, cache marks, the call, the ledger, settle (design 6.12). */
import { createAssistantMessageEventStream } from '@earendil-works/pi-ai';
import type { Api, AssistantMessage, AssistantMessageEvent, AssistantMessageEventStream, Model, SimpleStreamOptions, TranscriptContext } from '@earendil-works/pi-ai';
import type { CallIdentity, Clock, HarnessConfig, PiStream, ResolvedModel, StateStore } from '../contracts/index.ts';
import { HarnessError, messageOf, redact, sha256 } from '../core/index.ts';
import type { Breaker } from './breaker.ts';
import { frontOf, placeMarks } from './cache-marks.ts';
import type { Limiter, Ticket } from './limiter.ts';
import type { Money } from './money.ts';
import type { PracticeModel } from './practice/model.ts';
import { costOf, estimateTokens, worstCase } from './price.ts';
import { totalSetting, type VendorTotals } from './totals.ts';
import { SilenceWatch } from './silence.ts';
import { isBadToolCall, sortProblem } from './sort.ts';
import { fixRequest, keyFor, piModel, searchOf, streamsOf } from './vendors.ts';
import type { SearchLimits } from './vendors.ts';
import type { WarmFronts } from './warm.ts';

export interface StreamParts {
  config: HarnessConfig; state: StateStore; clock: Clock; env: Record<string, string | undefined>;
  practice: PracticeModel; money: Money; warm: WarmFronts;
  /** the limits over all builds, for real calls only */
  totals: VendorTotals | null;
  /** real models made this build, and only the practice model is here */
  notForPractice(build: string): boolean;
  limiter(m: ResolvedModel): Limiter; breaker(m: ResolvedModel): Breaker;
}
/** A web search inside one request: its limits, the price of one search, and how many came back with something. */
export type SearchOptions = SearchLimits & { price_micro_usd: number; done(found: number): void };
/** `onWait` tells the runner that the time now passing is a queue, not a silent model; `front` is WorkerContext.hash. */
export type PortOptions = SimpleStreamOptions & { onWait?: (waiting: boolean) => void; front?: string; search?: SearchOptions };

const TOKENS_A_SEARCH = 15_000; // what one search's results may add to the input: for the money check only

const LEVEL_IS_HIGH = new Set(['high', 'xhigh', 'max']);

export function streamFor(parts: StreamParts, model: ResolvedModel, who: CallIdentity): PiStream {
  const { config, state, clock, money, totals } = parts;
  const { record } = model;
  const { settings } = config;
  const usd = (micro: number): string => `USD ${(micro / 1_000_000).toFixed(micro > 0 && micro < 100_000 ? 4 : 2)}`;
  let cached = 0; // what the vendor's cache holds of this conversation, by its own count
  let attempt = 0;

  async function run(pi: Model<Api>, context: TranscriptContext, options: PortOptions, out: AssistantMessageEventStream): Promise<void> {
    const fail = (message: string, stopReason: 'error' | 'aborted' = 'error'): void => {
      const error: AssistantMessage = {
        role: 'assistant', content: [], api: pi.api, provider: pi.provider, model: pi.id, stopReason, errorMessage: redact(message),
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
        timestamp: clock.now().getTime(),
      };
      out.push({ type: 'error', reason: stopReason, error });
      out.end();
    };
    if (parts.notForPractice(who.build)) {
      return fail('error practice: Real models built this app, and only the practice model is here. It would write made-up work into your app, so nothing was done. Start the command again with LLM_MODE=live in front.');
    }
    const breaker = parts.breaker(model);
    const limiter = parts.limiter(model);
    const search = options.search;
    const searcher = search ? searchOf(record.vendor) : undefined;
    if (search && !searcher) return fail(`error bad_request: ${record.id} has no web search of its own that can be held to a list of sites.`); // never an answer without the search
    const input = estimateTokens(context.messages);
    const worst = worstCase(record, input + (search?.uses ?? 0) * TOKENS_A_SEARCH, cached, model.output) + (search?.uses ?? 0) * (search?.price_micro_usd ?? 0);
    const searched = { asked: 0, found: 0 };
    options.onWait?.(true);
    let ticket: Ticket;
    let settle: () => void;
    try {
      if (!(await breaker.pass(options.signal))) return fail(breaker.offline ? `error outage: the model service has not answered for ${settings.outage.max_min} minutes.` : `error busy: ${record.id} has only answered with errors for ${settings.outage.max_min} minutes.`);
      const fitsTotal = (): boolean => totals === null || totals.fits(record.vendor, worst);
      ticket = await limiter.acquire({
        priority: who.priority, room: () => (money.fits(who.phase, worst) && fitsTotal()) || (money.settled && (totals?.settled(record.vendor) ?? true)),
        ...(options.signal ? { signal: options.signal } : {}),
      });
      if (!money.fits(who.phase, worst)) {
        ticket.release();
        return fail('error budget: this request does not fit the money left for the build. Raise the budget to go on.');
      }
      if (totals && !fitsTotal()) {
        ticket.release();
        return fail(`error total: this request (up to ${usd(worst)}) does not fit the total for ${record.vendor}: ${usd(totals.spent(record.vendor))} of ${usd(totals.limit(record.vendor) ?? 0)} is spent. To go on, raise ${totalSetting(config, record.vendor)}, then resume.`);
      }
      const held = [money.hold(worst), ...(totals ? [totals.hold(record.vendor, worst)] : [])];
      settle = () => held.forEach((release) => release());
    } finally {
      options.onWait?.(false);
    }
    attempt += 1;
    const cut = new AbortController();
    const abort = (): void => cut.abort();
    options.signal?.addEventListener('abort', abort, { once: true });
    if (options.signal?.aborted) abort();
    let silent = '';
    const quiet = Math.min(record.silence_s ?? Infinity, LEVEL_IS_HIGH.has(model.level) ? settings.stream.silence_s_high_effort : settings.stream.silence_s);
    const watch = new SilenceWatch(clock, settings.stream.first_event_s * 1000, quiet * 1000, (say) => {
      silent = say;
      cut.abort();
    });
    let retryAfter: number | null = null;
    let requestId = '';
    let end: Extract<AssistantMessageEvent, { type: 'done' | 'error' }> | null = null;
    let sawStart = false;
    try {
      const { onWait: _wait, front: _front, search: _search, ...rest } = options;
      const sent: SimpleStreamOptions = {
        ...rest, signal: cut.signal, reasoning: model.level, maxTokens: model.output, cacheRetention: 'short', sessionId,
        disableContinuation: true, maxRetries: 0, maxRetryDelayMs: 0, identity: { attribution: null },
        onPayload: (payload) => {
          const marked = fixRequest(record.vendor, placeMarks(payload, record, context.messages, settings.cache), who.build);
          return search ? searcher!.add(marked, search) : marked;
        },
        onProviderStreamEvent: (event) => {
          watch.beat();
          if (!searcher) return;
          const seen = searcher.seen(event);
          searched.asked += seen.asked;
          searched.found += seen.found;
        },
        onResponse: ({ headers }) => {
          requestId = headers['request-id'] ?? headers['x-request-id'] ?? '';
          retryAfter = retryAfterMs(headers, clock);
          const left = Number(headers['anthropic-ratelimit-input-tokens-remaining'] ?? headers['x-ratelimit-remaining-tokens'] ?? Number.NaN);
          const reset = Date.parse(headers['anthropic-ratelimit-input-tokens-reset'] ?? '') - clock.now().getTime();
          if (Number.isFinite(left) && Number.isFinite(reset)) limiter.headroom(left, input, reset);
        },
      };
      const inner = config.live
        ? streamsOf(record).streamSimple(pi, context, { ...sent, apiKey: keyFor(record, parts.env) })
        : parts.practice.stream(who, clock, pi, context, sent);
      for await (const event of inner) {
        if (event.type === 'done' || event.type === 'error') {
          end = event;
          break;
        }
        watch.beat();
        if (event.type === 'start') sawStart = true;
        else if (record.cache.warm_after === 'first_event') parts.warm.mark(record, who, ticket.sentAt, options.front);
        out.push(event);
      }
    } catch (error) {
      if (!end) return fail(`error ${error instanceof HarnessError ? error.code : 'harness'}: ${messageOf(error)}`); // no key, unknown vendor: nothing was sent
    } finally {
      watch.stop();
      options.signal?.removeEventListener('abort', abort);
      try {
        if (end) await account(end, context, ticket.sentAt, sawStart, requestId, input, searched.asked, searched.asked * (search?.price_micro_usd ?? 0));
      } finally {
        settle();
        ticket.release();
      }
    }
    if (!end) return fail('Connection error: the stream ended without an answer.');
    if (end.type === 'done') {
      breaker.ok();
      parts.warm.mark(record, who, ticket.sentAt, options.front);
      const u = end.message.usage;
      cached = u.input + u.cacheRead + u.cacheWrite;
      search?.done(searched.found);
      out.push(end);
      return out.end();
    }
    const said = end.error;
    if (silent && !options.signal?.aborted) Object.assign(said, { stopReason: 'error', errorMessage: silent });
    const wait = retryAfter ?? retryDelayIn(said.errorMessage ?? '');
    said.errorMessage = redact(`${said.errorMessage ?? 'unknown error'}${wait === null ? '' : ` [retry after ${Math.ceil(wait)} ms]`}`);
    const problem = sortProblem(said);
    const refusedForRate = problem === 'ramp' || (problem === 'try_again' && /(?<![\w.])429(?!\w)|rate.?limit|slow_down|too many requests/i.test(said.errorMessage));
    if (refusedForRate) limiter.rateError(ticket.sentAt, wait ?? settings.retry.first_wait_s * 1000);
    // a tool call the vendor could not read is the model's slip, not an outage
    if (problem === 'offline' || (problem === 'try_again' && !refusedForRate && !isBadToolCall(said.errorMessage))) breaker.fail(problem === 'offline');
    else if (problem !== 'aborted') breaker.ok();
    out.push({ type: 'error', reason: said.stopReason === 'aborted' ? 'aborted' : 'error', error: said });
    out.end();
  }

  /** One ledger line for every attempt that reached the vendor: a cut stream is still billed. */
  async function account(end: Extract<AssistantMessageEvent, { type: 'done' | 'error' }>, context: TranscriptContext, sentAt: number, sawStart: boolean, requestId: string, input: number, searches: number, searchCost: number): Promise<void> {
    const message = end.type === 'done' ? end.message : end.error;
    const u = message.usage;
    let estimated = false;
    if (end.type === 'error' && sawStart) {
      const written = message.content.length ? estimateTokens(message.content) : 0;
      if (u.input + u.cacheRead + u.cacheWrite === 0) {
        u.input = input;
        estimated = true;
      }
      if (written > u.output) {
        u.output = written;
        estimated = true;
      }
    }
    const cost = costOf(record, u) + searchCost;
    const ok = end.type === 'done';
    money.add(cost);
    if (cost > 0) totals?.add({ ts: clock.now().toISOString(), build: who.build, vendor: record.vendor, model: record.id, cost_micro_usd: cost });
    await state.ledger.add({
      ts: clock.now().toISOString(), build: who.build, phase: who.phase, task: who.task, role: who.role, job: who.job,
      conversation: who.conversation, model: record.id, vendor: record.vendor, level: model.level,
      input: u.input, output: u.output, cache_read: u.cacheRead, cache_write: u.cacheWrite, reasoning: u.reasoning ?? 0,
      cost_micro_usd: cost, ok,
    });
    const front = frontOf(context.messages);
    const parts4 = [context.messages[0], front.group ? context.messages.find((m) => m.role === 'user') : null];
    const task = who.task ? state.tasks().find((t) => t.id === who.task) : undefined;
    state.log({
      kind: 'model', result: ok ? 'ok' : 'fail', task: who.task, conversation: who.conversation, job: who.job, model: record.id, attempt,
      role: who.role, ...(task?.screen ? { screen: task.screen } : task?.screens?.length ? { screens: task.screens } : {}),
      ...(task ? { try: (task.done_failures ?? 0) + 1 } : {}), ...(searches ? { searches } : {}),
      input: u.input, output: u.output, cache_read: u.cacheRead, cache_write: u.cacheWrite, cache_write_1h: u.cacheWrite1h ?? 0,
      cost_micro_usd: cost, estimated, stop: message.stopReason, ms: Math.round(clock.ms() - sentAt), request_id: requestId,
      prefix: sha256(JSON.stringify(parts4, (key, value: unknown) => (key === 'timestamp' ? undefined : value))),
      ...(ok ? {} : { why: redact(message.errorMessage ?? '') }),
    });
    if (message.diagnostics?.some((d) => d.type === 'anthropic_input_transformations')) {
      state.log({ kind: 'error', result: 'fail', code: 'thinking_dropped', conversation: who.conversation, task: who.task });
    }
    money.warn();
  }

  const sessionId = record.cache.key_rule === 'none' ? who.conversation : record.cache.key_rule === 'build' ? who.build : `${who.build}-${who.group ?? who.job}`;
  const streamFn = (pi: Model<Api>, context: TranscriptContext, options: PortOptions = {}): AssistantMessageEventStream => {
    const out = createAssistantMessageEventStream();
    run(pi, context, options, out).catch((error: unknown) => {
      const stopped = options.signal?.aborted === true;
      const message = {
        role: 'assistant', content: [], api: pi.api, provider: pi.provider, model: pi.id, stopReason: stopped ? 'aborted' : 'error',
        errorMessage: stopped ? 'Request was aborted' : `error harness: ${redact(messageOf(error))}`, timestamp: clock.now().getTime(),
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
      } as AssistantMessage;
      out.push({ type: 'error', reason: stopped ? 'aborted' : 'error', error: message });
      out.end();
    });
    return out;
  };
  return { model: piModel(record), streamFn, sessionId, thinkingLevel: model.level };
}

function retryAfterMs(headers: Record<string, string>, clock: Clock): number | null {
  const ms = Number.parseFloat(headers['retry-after-ms'] ?? '');
  if (Number.isFinite(ms)) return ms;
  const value = headers['retry-after'];
  if (!value) return null;
  const seconds = Number(value);
  const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(value) - clock.now().getTime();
  return Number.isFinite(wait) ? Math.max(0, wait) : null;
}

/** Google writes the wait into the error body, others into the sentence ("try again in 1m7.5s", "in 850ms"). */
export function retryDelayIn(text: string): number | null {
  const google = /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(text)?.[1];
  if (google) return Number(google) * 1000;
  const said = /try again in (?:(\d+)m(?!s))?\s*(?:([\d.]+)(ms|s))?/i.exec(text);
  if (!said || (!said[1] && !said[2])) return null;
  return Number(said[1] ?? 0) * 60_000 + Number(said[2] ?? 0) * (said[3] === 'ms' ? 1 : 1000);
}
