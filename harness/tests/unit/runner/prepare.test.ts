/** A model's small slips are repaired by the tool before the runner judges the arguments: the real tools, the real runner. */
import { describe, expect, it } from 'vitest';
import type { ToolDefinition, WorkerSpec } from '../../../src/contracts/index.ts';
import { systemClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import type { PracticeReply } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig } from '../models/helpers.ts';
import { bench, SCREEN } from '../tools/bench.ts';

const say = (name: string, args: Record<string, unknown> = {}): PracticeReply => ({ toolCalls: [{ name, arguments: args }] });

/** One conversation with the real `read` and `edit`; `replies` are what the model sends. */
async function converse(replies: PracticeReply[]) {
  const b = await bench({ role: { tools: ['read', 'edit'] }, files: { [SCREEN]: 'one\ntwo\nthree\n' } });
  const clock = systemClock; // real tools on a real disk: a pretend clock would run past them
  const fake = fakeState();
  const config = testConfig();
  let asked = 0;
  const seen: string[] = [];
  const modelPort = createModelPort({
    config, state: fake.state, clock, env: {}, random: () => 0.5,
    practice: createPracticeModel((r) => {
      seen.push(JSON.stringify(r.messages.at(-1)));
      return replies[asked++] ?? say('done');
    }),
  });
  const task = { ...b.now(), phase: '4' as const, group: 'G1', priority: 2, tries: {}, done_failures: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 } };
  fake.tasks.push(task);
  const done: ToolDefinition = { name: 'done', description: 'done', parameters: { type: 'object', properties: {} }, mode: 'sequential', timeoutMs: 5000, run: async () => ({ text: 'pass', ends: 'done' }) };
  const spec: WorkerSpec = {
    task, job: 'screen', backup: false, conversation: 'cnv_1', tools: [...b.box, done],
    context: { system: ['APP', 'ROLE'], group: 'GROUP', task: 'TASK', hash: 'h', tokens: 10, pictures: [] },
    limits: { turns: 10, cost_micro_usd: 2_000_000, minutes: 30 }, notes: async () => [], onUse: async () => undefined,
  };
  const result = await createRunner({ config, state: fake.state, clock, modelPort }).run(spec).result;
  return { result, seen, file: await b.text(SCREEN) };
}

describe('the runner repairs small slips with the tool\'s own prepareArguments (design 5.3)', () => {
  it.each<[string, Record<string, unknown>]>([
    ['oldText and newText beside path', { path: SCREEN, oldText: 'two', newText: 'TWO' }],
    ['one edit without a list', { path: SCREEN, edits: { oldText: 'two', newText: 'TWO' } }],
    ['edits as a JSON string', { path: SCREEN, edits: JSON.stringify([{ oldText: 'two', newText: 'TWO' }]) }],
  ])('%s', async (_name, args) => {
    const r = await converse([say('read', { path: SCREEN }), say('edit', args)]);
    expect(r.seen[2]).toContain('edited frontend/screens/SCR-006/Screen.tsx');
    expect(r.file).toBe('one\nTWO\nthree\n');
    expect(r.result.kind).toBe('done');
  });

  it('still refuses what cannot be repaired, in one short line', async () => {
    const r = await converse([say('read', { path: SCREEN }), say('edit', { path: SCREEN })]);
    expect(r.seen[2]).toContain('error bad_args: missing edits. Call edit again');
    expect(r.file).toBe('one\ntwo\nthree\n');
  });
});
