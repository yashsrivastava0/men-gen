/** Our ToolDefinition as Pi's AgentTool: own time limit, short errors, secrets hidden, results cut, pictures counted (design 5.4, 6.9). */
import type { AgentTool, AgentToolResult } from '@earendil-works/pi-agent-core';
import type { Clock, Settings, TaskRecord, ToolDefinition, ToolResult } from '../contracts/index.ts';
import { HarnessError, messageOf, redact, Seats, sha256 } from '../core/index.ts';

const MAX_CHARS = 60_000;

export interface ToolHost {
  clock: Clock;
  task: TaskRecord;
  pictures: Settings['pictures'];
  waiting(on: boolean): void; // the tool waits on a person or the gate: no active time passes
  finished(name: string, input: Record<string, unknown>, result: ToolResult): void;
}

export class ToolAdapter {
  readonly running = new Set<Promise<unknown>>();
  private shown = 0;
  private lastPicture = '';
  private readonly seats = new Seats(8);
  private readonly host: ToolHost;

  constructor(host: ToolHost) {
    this.host = host;
  }

  adapt(tool: ToolDefinition): AgentTool {
    // src/tools gives each tool its own repair of common slips; it runs before the arguments are judged (design 5.3)
    const repair = (tool as ToolDefinition & { prepareArguments?: (input: unknown) => unknown }).prepareArguments;
    return {
      name: tool.name, label: tool.name, description: tool.description, parameters: tool.parameters, executionMode: tool.mode,
      prepareArguments: (args) => {
        const fixed = repair ? repair(args) : args;
        const wrong = shortSchemaError(tool.parameters, fixed);
        if (wrong) throw new Error(`error bad_args: ${wrong} Call ${tool.name} again with corrected arguments.`);
        return fixed as typeof args;
      },
      execute: async (_id, params, signal) => {
        const seat = tool.mode === 'parallel' ? await this.seats.take(signal) : null;
        try {
          return await this.execute(tool, params as Record<string, unknown>, signal);
        } finally {
          seat?.();
        }
      },
    };
  }

  private async execute(tool: ToolDefinition, input: Record<string, unknown>, outer?: AbortSignal): Promise<AgentToolResult> {
    const { clock, task } = this.host;
    const cut = new AbortController();
    const done = new AbortController();
    const stop = (): void => cut.abort(outer?.reason);
    outer?.addEventListener('abort', stop, { once: true });
    if (tool.timeoutMs === null) this.host.waiting(true);
    let result: ToolResult;
    try {
      const work = (async () => tool.run(input, { signal: cut.signal, task }))();
      const tracked = work.catch(() => undefined).finally(() => this.running.delete(tracked));
      this.running.add(tracked);
      const races: Promise<ToolResult>[] = [work];
      if (tool.timeoutMs !== null) {
        const limit = tool.timeoutMs;
        races.push(clock.sleep(limit, done.signal).then(() => {
          cut.abort(new HarnessError('timeout', 'time limit'));
          return { text: `error timeout: ${tool.name} took longer than ${limit / 1000} s and was stopped. Ask for less at once, or try another way.`, error: 'timeout' as const };
        }));
      }
      if (outer) races.push(new Promise((resolve) => outer.addEventListener('abort', () => resolve({ text: 'error not_run: the run was stopped.', error: 'not_run' }), { once: true })));
      result = await Promise.race(races);
      work.catch(() => undefined); // a late failure after the limit has nobody left to tell
    } catch (error) {
      const code = error instanceof HarnessError ? error.code : 'harness';
      result = { text: `error ${code}: ${messageOf(error)}`, error: 'harness' };
    } finally {
      done.abort();
      outer?.removeEventListener('abort', stop);
      if (tool.timeoutMs === null) this.host.waiting(false);
    }
    const clean: ToolResult = { ...result, text: shorten(redact(result.text)) };
    const content: AgentToolResult['content'] = [];
    for (const picture of clean.pictures ?? []) {
      const hash = sha256(picture.base64);
      if (hash === this.lastPicture) clean.text += '\n(The picture is the same as before.)';
      else if (this.shown >= this.host.pictures.max) clean.text += `\n(No picture: this conversation has already seen ${this.shown}. Work from the words.)`;
      else {
        this.shown += 1;
        this.lastPicture = hash;
        content.push({ type: 'image', data: picture.base64, mimeType: picture.mime });
      }
    }
    content.unshift({ type: 'text', text: clean.text || '(empty)' });
    this.host.finished(tool.name, input, clean);
    return { content, details: undefined, ...(clean.error ? { isError: true } : {}) };
  }
}

export function shorten(text: string, max = MAX_CHARS): string {
  if (text.length <= max) return text;
  const half = Math.floor(max / 2);
  return `${text.slice(0, half)}\n… ${text.length - 2 * half} characters left out; ask for a smaller part …\n${text.slice(-half)}`;
}

/** Names what is missing or unknown in one line. Pi checks the types after this and corrects small slips. */
export function shortSchemaError(schema: Record<string, unknown>, args: unknown): string | null {
  if (!args || typeof args !== 'object' || Array.isArray(args)) return 'the arguments must be an object.';
  const given = args as Record<string, unknown>;
  const known = (schema['properties'] ?? {}) as Record<string, { enum?: unknown[]; items?: { properties?: object; required?: string[] } }>;
  const missing = ((schema['required'] ?? []) as string[]).filter((name) => given[name] === undefined);
  if (missing.length) return `missing ${missing.join(', ')}.`;
  for (const [name, value] of Object.entries(given)) {
    const field = known[name];
    if (!field && schema['additionalProperties'] === false) return `${name} is not an argument. Known: ${Object.keys(known).join(', ')}.`;
    if (field?.enum && value !== null && !field.enum.includes(value)) return `${name} must be one of ${field.enum.join(', ')}.`;
    const needed = Array.isArray(value) ? field?.items?.required ?? [] : [];
    for (const [i, entry] of (Array.isArray(value) ? value : []).entries()) {
      const gone = entry && typeof entry === 'object' ? needed.filter((n) => (entry as Record<string, unknown>)[n] === undefined) : [];
      if (gone.length) return `entry ${i + 1} of ${name} misses ${gone.join(', ')}. Each entry needs ${needed.join(', ')}.`;
    }
  }
  return null;
}
