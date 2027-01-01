/** `trace <app> [task]`: what happened and why, from the saved files. Without a task: spend and timeline. Changes nothing. */
import { join } from 'node:path';
import type { BuildLogLine, TaskRecord } from '../../contracts/index.ts';
import type { CliContext } from '../context.ts';
import { money } from '../context.ts';
import { EXIT, UsageError } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { lines, readSaved, spendBy, type Saved } from '../saved-files.ts';
import { mustExist } from '../with-app.ts';
import { appFolderName } from '../../compose/build-options.ts';

const cut = (value: unknown, max: number): string => {
  const one = plain(String(value ?? '')).replace(/\s+/g, ' ').trim();
  return one.length > max ? `${one.slice(0, max - 1)}…` : one;
};
const clock = (ts: string): string => ts.slice(11, 19);
const k = (n: number): string => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

function table(head: string[], rows: string[][]): string[] {
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  return [head, ...rows].map((r) => r.map((cell, i) => (i < 2 ? cell.padEnd(widths[i]!) : cell.padStart(widths[i]!))).join('  ').trimEnd());
}

function who(saved: Saved, id: unknown): string {
  const task = saved.tasks.find((t) => t.id === id);
  if (!task) return '';
  return `${task.role}${task.screen ? ` ${task.screen}` : task.area ? ` ${task.area}` : ''}`;
}

/** The lines of the build log that say something went on or wrong; single good tool calls are left to `trace <app> <task>`. */
function told(saved: Saved, line: BuildLogLine): string | null {
  const what = String(line.what ?? line.step ?? line.code ?? '');
  const why = line.why ?? line.say;
  if (line.kind === 'model') return line.result === 'ok' ? null : `${who(saved, line.task)} model call failed (${line.model}): ${cut(why, 200)}`;
  if (line.kind === 'tool') return line.result === 'ok' || line.result === 'pass' || !['done', 'cannot', 'request'].includes(String(line.tool)) ? null : `${who(saved, line.task)} ${line.tool} ${line.result}: ${cut(why, 200)}`;
  if (line.kind === 'decision') return `${who(saved, line.task)} ${what}${line.end ? `: ${line.end}` : ''}${why ? `: ${cut(why, 220)}` : ''}`;
  if (line.kind === 'trial' && line.result === 'ok') return null;
  // the timing lines of good steps are for working out where the time went, not for reading along
  if (line.step && (line.kind === 'gate' || line.kind === 'check' || line.kind === 'trial') && (line.result === 'ok' || line.result === 'pass')) return null;
  return `${line.kind} ${line.result}${what ? ` ${what}` : ''}${line.task ? ` ${who(saved, line.task)}` : ''}${why ? `: ${cut(why, 200)}` : ''}`;
}

export function overviewLines(saved: Saved): string[] {
  const build = saved.build!;
  const spent = saved.ledger.reduce((sum, l) => sum + l.cost_micro_usd, 0);
  const counts = new Map<string, number>();
  for (const t of saved.tasks) counts.set(t.status, (counts.get(t.status) ?? 0) + 1);
  const spend = spendBy(saved.ledger, ['vendor', 'job', 'model']).map((s) => [
    s.vendor, `${s.job} (${s.model})`, String(s.calls), String(s.failed), k(s.input), k(s.cache_read), k(s.cache_write), k(s.output), money(s.cost_micro_usd),
  ]);
  const vendors = spendBy(saved.ledger, ['vendor']).map((s) => `${s.vendor} ${money(s.cost_micro_usd)} (${s.calls} calls)`);
  const timeline = saved.log.flatMap((line) => {
    const say = told(saved, line);
    return say ? [`${clock(line.ts)}  ${line.phase.padEnd(3)} ${say}`] : [];
  });
  return [
    `${build.app}  phase ${build.phase}  ${build.status}${build.paused_because ? `: ${plain(build.paused_because)}` : ''}`,
    `Spent ${money(spent)}${vendors.length ? `: ${vendors.join(', ')}` : ''}`,
    `Tasks ${saved.tasks.length}: ${[...counts].map(([status, n]) => `${n} ${status}`).join(', ')}`,
    '',
    'Spend by job',
    ...table(['Vendor', 'Job (model)', 'Calls', 'Failed', 'Input', 'Cached', 'Written', 'Output', 'Cost'], spend),
    '',
    'What happened',
    ...timeline,
    '',
    'One task in full: trace <app> <task ID, screen ID or role>',
  ];
}

export function findTasks(saved: Saved, wanted: string): TaskRecord[] {
  const exact = saved.tasks.filter((t) => t.id === wanted);
  if (exact.length) return exact;
  return saved.tasks.filter((t) => t.id.startsWith(wanted) || t.id.endsWith(wanted) || t.screen === wanted || t.role === wanted);
}

/** Long texts in the arguments (file contents) are shown by their length. */
function args(input: unknown): string {
  return cut(JSON.stringify(input, (_key, value: unknown) => (typeof value === 'string' && value.length > 100 ? `(${value.length} chars)` : value)), 160);
}

interface Row {
  at: string;
  message?: {
    role: string; toolName?: string; toolCallId?: string; isError?: boolean;
    content: string | { type: string; text?: string; name?: string; id?: string; arguments?: unknown }[];
  };
}
const textOf = (content: NonNullable<Row['message']>['content']): string => (typeof content === 'string' ? content : content.flatMap((c) => (c.type === 'text' ? [c.text ?? ''] : [])).join('\n'));

/** A conversation as what the worker said and did, with what each call answered. */
export function conversationLines(rows: Row[]): string[] {
  const results = new Map(rows.flatMap((r) => (r.message?.role === 'toolResult' ? [[r.message.toolCallId!, r.message] as const] : [])));
  const out: string[] = [];
  for (const { at, message } of rows) {
    if (!message) continue;
    if (message.role === 'user' || message.role === 'system') {
      const text = textOf(message.content);
      // the opening blocks are the sheet; later messages are what the harness told the worker
      if (out.length && text) out.push(`${clock(at)}  told: ${cut(text, 200)}`);
      continue;
    }
    if (message.role !== 'assistant' || typeof message.content === 'string') continue;
    for (const part of message.content) {
      if (part.type === 'text' && part.text?.trim()) out.push(`${clock(at)}  said: ${cut(part.text, 200)}`);
      if (part.type !== 'toolCall') continue;
      const result = results.get(part.id!);
      const answer = result ? textOf(result.content) : '(no answer yet)';
      const bad = result?.isError || /^(error|did-not-run)|: (fail|did-not-run)/.test(answer);
      out.push(`${clock(at)}  ${part.name} ${args(part.arguments)}`);
      if (bad || part.name === 'check' || part.name === 'done') out.push(`            → ${cut(answer, bad ? 400 : 160)}`);
    }
  }
  return out;
}

export function taskHeader(saved: Saved, task: TaskRecord): string[] {
  const spend = saved.ledger.filter((l) => l.task === task.id);
  const cost = spend.reduce((sum, l) => sum + l.cost_micro_usd, 0);
  return [
    `${task.id}  ${task.role}${task.screen ? ` ${task.screen}` : ''}  "${plain(task.title)}"`,
    `status ${task.status} (${task.step}), ${task.used.turns} turns, ${task.done_failures} failed done, ${task.restarts} restarts, ${Math.round(task.used.active_ms / 1000)} s of work, ${money(cost)} in ${spend.length} calls`,
    ...(task.outcome ? [`outcome ${task.outcome.kind}: ${cut(task.outcome.say, 300)}`] : []),
    ...(task.brief.why ? [`blocked: ${cut(task.brief.why, 300)}`] : []),
    ...saved.log.filter((l) => l.task === task.id && (l.kind === 'decision' || l.kind === 'error' || l.kind === 'check' || l.kind === 'gate'))
      .map((l) => `${clock(l.ts)}  ${told(saved, l) ?? ''}`),
  ];
}

export async function trace(ctx: CliContext, o: { app: string; task: string | null }): Promise<number> {
  await mustExist(ctx, o.app);
  const root = join(ctx.buildsDir, appFolderName(o.app));
  const saved = await readSaved(root);
  if (!saved.build) throw new UsageError(`The build "${plain(o.app)}" was never started.`);
  if (o.task === null) {
    for (const line of overviewLines(saved)) ctx.out(line);
    return EXIT.ok;
  }
  const found = findTasks(saved, o.task);
  if (found.length === 0) throw new UsageError(`No task matches "${plain(o.task)}". Give a task ID, a screen ID or a role.`);
  if (found.length > 1) {
    ctx.out(`${found.length} tasks match; name one by its ID:`);
    for (const t of found) ctx.out(`  ${t.id}  ${t.role}${t.screen ? ` ${t.screen}` : ''}  ${t.status}  ${money(t.used.cost_micro_usd)}  ${cut(t.title, 60)}`);
    return EXIT.ok;
  }
  const task = found[0]!;
  for (const line of taskHeader(saved, task)) ctx.out(line);
  for (const conversation of task.conversations) {
    const calls = saved.ledger.filter((l) => l.conversation === conversation);
    ctx.out('');
    ctx.out(`Conversation ${conversation}${calls.length ? ` (${calls[0]!.model}, ${calls.length} calls, ${money(calls.reduce((s, l) => s + l.cost_micro_usd, 0))})` : ''}`);
    for (const line of conversationLines(await lines<Row>(join(root, 'state', 'transcripts', `${conversation}.jsonl`)))) ctx.out(line);
  }
  return EXIT.ok;
}
