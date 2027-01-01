/** The proof: the real tool box, the real runner and the practice model; a listed worker calls the plug-in's tool, an unlisted one cannot. */
import { describe, expect, it } from 'vitest';
import type { BuildLogLine, RoleName, ToolDefinition, ToolName, WorkerSpec } from '../../../src/contracts/index.ts';
import { systemClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import type { PracticeReply, PracticeRequest } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig } from '../models/helpers.ts';
import { bench } from '../tools/bench.ts';
import { fake, started } from './fake.ts';

const say = (name: string, args: Record<string, unknown> = {}): PracticeReply => ({ toolCalls: [{ name, arguments: args }] });

/** One conversation of a worker of `role`, with the tools its tool box gives it. */
async function converse(role: RoleName, own: ToolName[], replies: PracticeReply[], tools = ['echo', 'die']) {
  const plugin = await started({ fake: fake({ tools }) });
  const b = await bench({ role: { name: role, tools: own }, deps: { plugins: plugin.host } });
  const log: Partial<BuildLogLine>[] = [];
  b.state.log = (line) => void log.push(line);
  const fakes = fakeState();
  const config = testConfig();
  const asked: PracticeRequest[] = [];
  const modelPort = createModelPort({
    config, state: fakes.state, clock: systemClock, env: {}, random: () => 0.5,
    practice: createPracticeModel((r) => {
      asked.push(structuredClone(r));
      return replies[asked.length - 1] ?? say('done');
    }),
  });
  const task = { ...b.now(), role, phase: '4' as const, group: 'G1', priority: 2, tries: {}, done_failures: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 } };
  fakes.tasks.push(task);
  const done: ToolDefinition = { name: 'done', description: 'done', parameters: { type: 'object', properties: {} }, mode: 'sequential', timeoutMs: 5000, run: async () => ({ text: 'pass', ends: 'done' }) };
  const spec: WorkerSpec = {
    task, job: role, backup: false, conversation: 'cnv_1', tools: [...b.box, done],
    context: { system: ['APP', 'ROLE'], group: 'GROUP', task: 'TASK', hash: 'h', tokens: 10, pictures: [] },
    limits: { turns: 10, cost_micro_usd: 2_000_000, minutes: 30 }, notes: async () => [], onUse: async () => undefined,
  };
  const runner = createRunner({ config, state: fakes.state, clock: systemClock, modelPort });
  const result = await runner.run(spec).result;
  const offered = asked[0]!.tools.map((t) => t.name);
  const heard = (turn: number): string => JSON.stringify(asked[turn]!.messages.at(-1));
  /** the same saved conversation after a restart in which the plug-in did not start */
  const goOnWithout = () => runner.run({ ...spec, tools: spec.tools.filter((t) => !t.name.includes('__')) }).result;
  return { result, offered, heard, asked, log, goOnWithout };
}

describe('a worker and a plug-in', () => {
  it('a listed role is offered the tool, calls it and reads the server\'s answer, marked as data', async () => {
    const c = await converse('screen', ['read'], [say('fake__echo', { text: 'from the worker' })]);
    expect(c.offered).toEqual(['read', 'fake__die', 'fake__echo', 'done']);
    expect(c.heard(1)).toContain('<data from=\\"the plug-in fake\\" about=\\"fake__echo\\">\\necho: from the worker\\n</data>');
    expect(c.result.kind).toBe('done');
    expect(c.log).toEqual([expect.objectContaining({ kind: 'tool', tool: 'fake__echo', role: 'screen', result: 'ok' })]);
  });

  it('a picture a plug-in returns is shown to the worker', async () => {
    const c = await converse('screen', ['read'], [say('fake__picture')], ['picture']);
    expect(c.heard(1)).toContain('"type":"image"');
    expect(c.heard(1)).toContain('"mimeType":"image/png"');
    expect(c.heard(1)).toContain('a chart');
    expect(c.result.kind).toBe('done');
  });

  it('an unlisted role does not see it, and calling it by name reaches no server', async () => {
    const c = await converse('reviewer', ['read'], [say('fake__echo', { text: 'sneaked in' })]);
    expect(c.offered).toEqual(['read', 'done']);
    expect(c.heard(1)).toContain('error not_found: this role has no fake__echo. Use one of: read, done.');
    expect(c.heard(1)).not.toContain('echo: sneaked in');
    expect(c.log).toEqual([]);
  });

  it('a missing argument is refused before the server, and a server that dies does not end the worker', async () => {
    const c = await converse('screen', ['read'], [say('fake__echo'), say('fake__die'), say('fake__echo', { text: 'again' })]);
    expect(c.heard(1)).toContain('error bad_args: missing text. Call fake__echo again');
    expect(c.heard(2)).toContain('error not_run: the plug-in fake ended with code 3. Go on without it.');
    expect(c.heard(3)).toContain('error not_run: the plug-in fake ended with code 3. Go on without it.');
    expect(c.result.kind).toBe('done');
    expect(c.log.map((l) => l.result)).toEqual(['did-not-run', 'did-not-run']);
  });

  it('a saved conversation goes on when its plug-in is gone after a restart', async () => {
    const c = await converse('fixer', ['read'], [say('fake__echo', { text: 'before' }), say('done'), say('fake__echo', { text: 'after' })]);
    const turns = c.asked.length;
    expect((await c.goOnWithout()).kind).toBe('done');
    expect(c.asked[turns]!.tools.map((t) => t.name)).toEqual(['read', 'done']);
    expect(c.heard(turns + 1)).toContain('error not_found: this role has no fake__echo. Use one of: read, done.');
  });
});
