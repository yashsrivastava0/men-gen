/** One conversation of one worker on Pi's Agent, from the first block to its result (design 5.1). */
import { Agent } from '@earendil-works/pi-agent-core';
import type { AgentMessage, AgentTurnContext, StreamFn } from '@earendil-works/pi-agent-core';
import type { Picture, ResolvedModel, TaskRecord, ToolResult, WorkerResult, WorkerSpec } from '../contracts/index.ts';
import { messageOf, redact, redactDeep, sha256 } from '../core/index.ts';
import type { RunnerDeps } from './index.ts';
import { guessTokens, Room, WorkTime } from './limits.ts';
import { afterFailure } from './retry.ts';
import { Stuck } from './stuck.ts';
import { ToolAdapter } from './tools.ts';
import { cutPoint, trimmed } from './trim.ts';

type Assistant = Extract<AgentMessage, { role: 'assistant' }>;
type Outcome = Pick<WorkerResult, 'kind' | 'why' | 'problem'>;
const GRACE_MS = 10_000;
/** The task is over for everybody else; another model call for it would be paid for nothing. */
const OVER = new Set(['blocked', 'done', 'placeholder', 'failed', 'cancelled']);

/** One line for a read or a search that worked, so the next conversation knows without doing it again. */
export function seen(name: string, input: Record<string, unknown>, text: string): string | null {
  const head = text.split('\n')[0]!;
  // one call may read several files: each has its own head line
  if (name === 'read') return (text.match(/^\S+ {2}(?:lines \d+-\d+ of \d+|picture, .*)$/gm) ?? [head]).slice(0, 8).join('; ').replace(/ +/g, ' ');
  if (name === 'glob') return `glob ${String(input.pattern)}: ${text.split('\n').length} found`;
  if (name !== 'grep') return null;
  const files = [...new Set([...text.matchAll(/^([^\n:]+):\d+:/gm)].map((m) => m[1]!))];
  return `grep "${String(input.pattern)}": ${files.length ? files.slice(0, 5).join(', ') + (files.length > 5 ? ` and ${files.length - 5} more` : '') : 'no match'}`;
}

/**
 * Old tool results go as soon as this many tokens of them stand there: every later turn pays for them, and a small model loses
 * its way in them. Each cut writes the cache anew from that place, so it is done rarely and in one big step.
 */
const BIG_CUT = 24_000;

export class Conversation {
  private readonly deps: RunnerDeps;
  private readonly spec: WorkerSpec;
  private readonly onBackup: Set<string>;
  private readonly used: TaskRecord['used'];
  private readonly before: TaskRecord['used'];
  private readonly stuck = new Stuck();
  private readonly room = new Room();
  private cutTo = 0; // tool results before this message are sent cut (C3)
  private readonly stopper = new AbortController();
  private readonly waitOver = new AbortController();
  private readonly time: WorkTime;
  private readonly adapter: ToolAdapter;
  private agent: Agent | null = null;
  private model: ResolvedModel;
  private outcome: Outcome | null = null;
  private ending: ToolResult | null = null;
  private lastResults: string[] = [];
  private readonly looked = new Set<string>();
  private pausing = false;
  private stalled = false;
  private failures = 0;
  private nudges = 0;
  private cuts = 0;
  private warned = false;
  private askedInReply = false;
  private doneFailed = false;
  private finished: Promise<WorkerResult> | null = null;

  constructor(deps: RunnerDeps, spec: WorkerSpec, onBackup: Set<string>) {
    this.deps = deps;
    this.spec = spec;
    this.onBackup = onBackup;
    this.before = { ...spec.task.used };
    this.used = { ...spec.task.used };
    this.model = deps.modelPort.resolve(spec.job, { backup: spec.backup || onBackup.has(spec.task.id) });
    this.time = new WorkTime(deps.clock, deps.config.settings.task.stall_s * 1000, () => {
      this.stalled = true;
      this.agent?.abort();
    });
    this.adapter = new ToolAdapter({
      clock: deps.clock, task: spec.task, pictures: deps.config.settings.pictures,
      waiting: (on) => this.time.wait(on),
      finished: (name, input, result) => this.toolFinished(name, input, result),
    });
  }

  run(): Promise<WorkerResult> {
    this.finished ??= this.live().catch((error: unknown): Outcome => ({ kind: 'harness_fault', why: messageOf(error) })).then(async (outcome) => {
      this.agent?.clearAllQueues(); // abort leaves them full
      await this.toolsEnded();
      this.numbers();
      this.time.stop();
      await this.spec.onUse({ ...this.used });
      return { ...outcome, why: redact(outcome.why), used: { ...this.used }, lastResults: this.lastResults.slice(-6), looked: [...this.looked] };
    });
    return this.finished;
  }

  pause(): void {
    this.pausing = true;
    this.waitOver.abort(); // a wait before the next attempt can last ten minutes
  }

  async stop(): Promise<void> {
    this.stopper.abort();
    this.agent?.abort();
    await this.finished;
  }

  private async live(): Promise<Outcome> {
    const saved = await this.replay();
    let start: 'prompt' | 'continue' = saved.length ? 'continue' : 'prompt';
    let agent = this.begin(saved);
    if (!saved.length) await this.keep(agent.state.messages[0]);
    for (;;) {
      if (this.stopper.signal.aborted) return { kind: 'cancelled', why: 'The task was stopped.' };
      if (start === 'prompt') await agent.prompt(this.firstMessages());
      else await agent.continue();
      start = 'continue';
      if (this.stopper.signal.aborted) return { kind: 'cancelled', why: 'The task was stopped.' };
      if (this.outcome) return this.outcome;
      const last = agent.state.messages.at(-1);
      if (last?.role !== 'assistant' || (last.stopReason !== 'error' && last.stopReason !== 'aborted')) {
        return { kind: 'harness_fault', why: 'The loop ended without a result.' };
      }
      agent.state.messages = agent.state.messages.slice(0, -1); // a failed reply was never accepted (design 6.8)
      if (this.stalled) Object.assign(last, { stopReason: 'error', errorMessage: 'error silent: nothing moved for too long.' });
      this.stalled = false;
      this.failures += 1;
      const message = last.errorMessage ?? 'no reason given';
      const problem = this.deps.modelPort.sort(last);
      const next = afterFailure({
        port: this.deps.modelPort, config: this.deps.config, model: this.model, problem, attempt: this.failures, message,
        answered: agent.state.messages.some((m) => m.role === 'assistant'),
      });
      if (next.do === 'end') {
        if (next.moved) this.onBackup.add(this.spec.task.id);
        return { kind: next.kind, why: next.why, problem };
      }
      if (this.pausing) return { kind: 'paused', why: 'Paused between two attempts.' };
      if (next.do === 'backup') {
        this.onBackup.add(this.spec.task.id);
        this.model = next.model;
        this.failures = 0;
        agent = this.begin(agent.state.messages);
        continue;
      }
      this.time.wait(true);
      await this.deps.clock.sleep(next.ms, AbortSignal.any([this.stopper.signal, this.waitOver.signal])).catch(() => undefined); // stopped or paused: seen below
      this.time.wait(false);
      if (this.pausing && !this.stopper.signal.aborted) return { kind: 'paused', why: 'Paused between two attempts.' };
    }
  }

  private begin(history: readonly AgentMessage[]): Agent {
    const { spec } = this;
    const tools = spec.tools.map((t) => this.adapter.adapt(t));
    const system: AgentMessage = {
      role: 'system', timestamp: 0, content: spec.context.system.map((text) => ({ type: 'text', text })),
      toolsAdded: tools.map((t) => ({ name: t.name, description: t.description, parameters: t.parameters })),
    };
    const { task } = spec;
    const pi = this.deps.modelPort.streamFor(this.model, {
      build: task.build, phase: task.phase, job: spec.job, role: task.role, task: task.id, conversation: spec.conversation, group: task.group, priority: task.priority,
    });
    const inner = pi.streamFn as StreamFn;
    const streamFn: StreamFn = (model, context, options) => {
      this.time.request(true);
      const ours = { onWait: (on: boolean) => this.time.wait(on), front: spec.context.hash };
      return inner(model, context, { ...options, ...ours });
    };
    const agent = new Agent({
      initialState: { model: pi.model as never, thinkingLevel: pi.thinkingLevel as 'medium', messages: history.length ? [...history] : [system], tools },
      streamFn, sessionId: pi.sessionId, steeringMode: 'all', identity: { attribution: null },
      transformContext: async (messages) => (this.cutTo ? trimmed(messages, this.cutTo) : messages),
      beforeToolCall: async ({ assistantMessage, toolCall }) => this.mayRun(assistantMessage, toolCall.id),
      missingToolError: (call) => `error not_found: this role has no ${call.name}. Use one of: ${spec.tools.map((t) => t.name).join(', ')}.`,
      finishTurn: async (turn) => {
        this.time.request(false);
        if (turn.message.stopReason === 'error' || turn.message.stopReason === 'aborted') return undefined;
        this.outcome = await this.judge(turn).catch((error: unknown): Outcome => ({ kind: 'harness_fault', why: messageOf(error) }));
        return this.outcome ? { action: 'end' } : { action: 'continue' };
      },
    });
    agent.subscribe(async (event) => {
      if (event.type === 'message_update' || event.type === 'message_start') this.time.move();
      if (event.type !== 'message_end') return;
      const { message } = event;
      if (message.role === 'assistant') {
        this.time.request(false);
        if (message.stopReason === 'error' || message.stopReason === 'aborted') return;
      }
      await this.keep(message);
    });
    this.agent = agent;
    return agent;
  }

  /** A row that cannot be saved is our fault, not the model's: it must not look like a failed reply. */
  private async keep(message: AgentMessage | undefined): Promise<void> {
    try {
      await this.deps.state.transcript(this.spec.conversation).append(redactDeep({ at: this.deps.clock.now().toISOString(), message }));
    } catch (error) {
      this.outcome = { kind: 'harness_fault', why: `The conversation could not be saved: ${messageOf(error)}` };
      throw error;
    }
  }

  private firstMessages(): AgentMessage[] {
    const { group, task, pictures, taskPictures = [] } = this.spec.context;
    const image = (p: Picture) => ({ type: 'image' as const, data: p.base64, mimeType: p.mime });
    const words = (text: string): { type: 'text'; text: string } => ({ type: 'text', text });
    return [
      ...(group ? [{ role: 'user' as const, content: [words(group), ...pictures.map(image)], timestamp: 0 }] : []),
      { role: 'user', content: [words(task), ...(group ? [] : pictures.map(image)), ...taskPictures.map(image)], timestamp: 0 },
    ];
  }

  /** `done` and `cannot` end the task: what stands after them in the same reply does not run (design 5.4). */
  private mayRun(reply: Assistant, id: string): { block: true; reason: string } | undefined {
    const calls = reply.content.flatMap((c) => (c.type === 'toolCall' ? [c] : []));
    const at = calls.findIndex((c) => c.id === id);
    const end = calls.findIndex((c) => c.name === 'done' || c.name === 'cannot');
    if (end !== -1 && at > end) return { block: true, reason: 'error not_run: done or cannot ends the task. Put this before it.' };
    if (at === end && this.askedInReply) return { block: true, reason: 'error not_run: your copy changes after this reply. Call it next turn.' };
    return undefined;
  }

  private toolFinished(name: string, input: Record<string, unknown>, result: ToolResult): void {
    this.time.move();
    this.stuck.record(name, input, result.text, Boolean(result.error));
    const looked = result.error ? null : seen(name, input, result.text);
    if (looked) this.looked.add(looked);
    else this.lastResults.push(`${name}: ${result.text.slice(0, 400)}`);
    if (result.ends) this.ending = result;
    if (name === 'request' && !result.error) this.askedInReply = true;
    if (name === 'done' && !result.ends) this.doneFailed = true;
  }

  /** Between two turns, after every tool result: count, decide, then bring the copy up to date and tell (design 4.11). */
  private async judge({ message, toolResults, context }: AgentTurnContext): Promise<Outcome | null> {
    const { settings } = this.deps.config;
    this.failures = 0;
    this.askedInReply = false;
    this.used.turns += 1;
    this.numbers();
    const u = message.usage;
    const at = context.messages.indexOf(message);
    this.room.count(u.input + u.cacheRead + u.cacheWrite, u.output, trimmed(context.messages.slice(0, at), this.cutTo), at + 1);
    await this.spec.onUse({ ...this.used });
    const said = message.content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join(' ').trim();
    if (said) this.lastResults.push(`said: ${redact(said).slice(-300)}`);
    for (const r of toolResults) {
      const text = r.content.flatMap((c) => (c.type === 'text' ? [c.text] : [])).join('\n');
      // Blocked calls and bad arguments never reach the tool, so they are counted here (design 5.1, rule 2).
      if (r.isError && /not_run|bad_args|not_found|Invalid arguments|Validation failed|not executed/.test(text)) this.stuck.record(r.toolName, {}, text, true);
    }
    if (this.ending) return { kind: this.ending.ends ?? 'done', why: this.ending.text };
    // the gate blocked it, or it was ended from outside, while this conversation stood in a tool
    const now = this.deps.state.tasks().find((t) => t.id === this.spec.task.id);
    if (now && OVER.has(now.status)) return { kind: 'cancelled', why: `The task is ${now.status}, so its conversation ends.` };
    if (this.doneFailed) {
      this.doneFailed = false;
      const over = this.triesOver();
      if (over) return { kind: 'tries_used', why: over };
    }
    const hints: string[] = [];
    if (message.stopReason === 'length') {
      this.cuts += 1;
      if (this.cuts >= 2) return { kind: 'stalled', why: 'Two replies in a row were cut at the length limit.' };
      hints.push('Your reply was cut at the length limit, so none of its calls ran. Write smaller parts: one file or one edit in each reply.');
    } else {
      this.cuts = 0;
      if (!message.content.some((c) => c.type === 'toolCall')) {
        this.nudges += 1;
        if (this.nudges > 2) return { kind: 'stalled', why: 'The worker answered without calling a tool, after two reminders.' };
        hints.push(said ? 'Call a tool through the tool interface, or end with `done` or `cannot`.' : 'Your reply was empty. Continue: call a tool, or end with `done` or `cannot`.');
      } else this.nudges = 0; // in a row, as with cut replies: a long task may think aloud now and then
    }
    const circle = this.stuck.turn();
    if (circle?.stop) return { kind: 'stalled', why: circle.say };
    if (circle && !hints.length) hints.push(circle.say);
    const { limits } = this.spec;
    if (this.used.turns >= limits.turns) return { kind: 'capped', why: `The task used its ${limits.turns} turns.` };
    if (this.used.cost_micro_usd >= limits.cost_micro_usd) return { kind: 'capped', why: 'The task used its money.' };
    if (this.used.active_ms >= limits.minutes * 60_000) return { kind: 'capped', why: `The task used its ${limits.minutes} minutes.` };
    if (!this.warned && this.used.turns >= limits.turns * 0.8) {
      this.warned = true;
      hints.push(`${limits.turns - this.used.turns} turns are left. Finish what matters most, then call \`done\`.`);
    }
    if (this.pausing) return { kind: 'paused', why: 'Paused after a finished turn.' };
    const notes = await this.spec.notes(); // the copy is up to date before the note is sent
    const role = this.model.record.note_role;
    for (const note of notes) this.agent?.steer(role === 'system' ? { role: 'system', content: note, timestamp: 0 } : { role: 'user', content: note, timestamp: 0 });
    if (hints.length) this.agent?.steer({ role: 'user', content: hints.join('\n'), timestamp: 0 });
    const next = [...context.messages, ...notes.map((n) => ({ content: n }))];
    this.cut(context.messages, BIG_CUT);
    let left = this.room.left(this.model, settings.context, next);
    if (left < settings.context.reserve && this.cut(context.messages, settings.context.reserve / 2)) left = this.room.left(this.model, settings.context, next);
    if (left < settings.context.reserve) return { kind: 'handover', why: `The conversation is nearly full (${left} tokens left).` };
    return null;
  }

  /** Cuts old tool results when that frees enough to go on: cheaper than a new conversation that reads it all again. */
  private cut(messages: readonly AgentMessage[], enough: number): boolean {
    const upTo = cutPoint(messages);
    if (upTo <= this.cutTo) return false;
    const freed = Math.floor((guessTokens(trimmed(messages, this.cutTo)) - guessTokens(trimmed(messages, upTo))) * this.room.measure);
    if (freed < enough) return false;
    this.cutTo = upTo;
    this.room.drop(freed);
    return true;
  }

  private triesOver(): string | null {
    const { tries } = this.deps.config.settings;
    const task = this.deps.state.tasks().find((t) => t.id === this.spec.task.id) ?? this.spec.task;
    const last = this.spec.job === 'fixer-try3' && this.spec.task.brief?.['try3'] !== false; // a task that is only `strong` counts as usual
    const allowed = last ? tries.per_fault : tries.per_fault - 1; // the last try is a new conversation
    const fault = Object.entries(task.tries).find(([, n]) => n >= allowed);
    if (fault) return `The fault ${fault[0]} is still there after ${fault[1]} tries.`;
    return task.done_failures >= tries.per_task ? `\`done\` failed ${task.done_failures} times.` : null;
  }

  private numbers(): void {
    this.used.active_ms = this.before.active_ms + this.time.ms();
    this.used.cost_micro_usd = Math.max(this.before.cost_micro_usd, this.deps.state.ledger.spent({ task: this.spec.task.id }));
  }

  /** A copy may be deleted only after every tool has ended; one that ignores the stop signal is waited for a short time. */
  private async toolsEnded(): Promise<void> {
    if (!this.adapter.running.size) return;
    const over = new AbortController();
    const grace = this.deps.clock.sleep(GRACE_MS, over.signal).then(() => 'late', () => 'ended');
    const all = Promise.allSettled([...this.adapter.running]).then(() => 'ended');
    if ((await Promise.race([all, grace])) === 'late') {
      this.deps.state.log({ kind: 'error', result: 'fail', code: 'tool_did_not_stop', task: this.spec.task.id, conversation: this.spec.conversation });
    }
    over.abort();
  }

  /** After a restart: the saved rows, and "interrupted" for a call that never got its result (design 5.9). */
  private async replay(): Promise<AgentMessage[]> {
    const rows = (await this.deps.state.transcript(this.spec.conversation).read()) as { message?: AgentMessage }[];
    const messages = rows.flatMap((r) => (r.message ? [r.message] : []));
    if (!messages.some((m) => m.role === 'user')) return [];
    const system = messages[0];
    const same = system?.role === 'system' && sha256(JSON.stringify(system.content)) === sha256(JSON.stringify(redactDeep(this.spec.context.system.map((text) => ({ type: 'text', text })))));
    if (!same) throw new Error('The saved conversation has another system prompt, so it cannot go on. Start a new conversation.');
    const answered = new Set(messages.flatMap((m) => (m.role === 'toolResult' ? [m.toolCallId] : [])));
    const last = messages.findLast((m) => m.role === 'assistant');
    if (last?.role === 'assistant') {
      for (const c of last.content) {
        if (c.type === 'toolCall' && !answered.has(c.id)) {
          messages.push({ role: 'toolResult', toolCallId: c.id, toolName: c.name, isError: true, timestamp: 0, content: [{ type: 'text', text: 'error not_run: interrupted by a restart. Look at the files, then call it again if it is still needed.' }] });
        }
      }
    }
    if (messages.at(-1)?.role === 'assistant') messages.push({ role: 'user', content: 'The build was restarted. Go on where you stopped.', timestamp: 0 });
    return messages;
  }
}
