/** The model check at the start, live, against a port that answers from a script: no vendor is called. */
import { describe, expect, it } from 'vitest';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort, createPracticeModel } from '../../../src/models/index.ts';
import { probeModels } from '../../../src/models/probe.ts';
import { fakeState, testConfig } from './helpers.ts';

type Reply = { stopReason: string; errorMessage?: string; content: unknown[]; usage: { cacheRead: number } };
const GOOD: Reply = { stopReason: 'stop', content: [{ type: 'text', text: 'red' }, { type: 'toolCall', name: 'answer', arguments: { word: 'ready' } }], usage: { cacheRead: 10 } };
const BUSY: Reply = { stopReason: 'error', errorMessage: '503 This model is currently experiencing high demand.', content: [], usage: { cacheRead: 0 } };

const probe = async (answers: (model: string, call: number) => Reply) => {
  const config = testConfig((c) => (c.live = true));
  const real = createModelPort({ config, state: fakeState().state, clock: new FakeClock(), env: {}, practice: createPracticeModel(() => ({})), random: () => 0.5 });
  const calls: Record<string, number> = {};
  const port = {
    ...real,
    streamFor: (model: Parameters<typeof real.streamFor>[0]) => {
      const id = model.record.id;
      calls[id] = (calls[id] ?? 0) + 1;
      const reply = answers(id, calls[id]!);
      return { model: {}, sessionId: 's', thinkingLevel: 'low', streamFn: () => ({ result: async () => reply }) };
    },
  };
  const main = real.resolve('screen').record.id;
  const backup = real.resolve('screen', { backup: true }).record.id;
  const items = await probeModels(port, { sleep: async () => {} }, config, 'bld_1', ['screen']);
  return { items, calls, main, backup, failed: items.filter((i) => i.verdict === 'fail') };
};

describe('the model check when a vendor is busy', () => {
  it('a busy backup warns and does not stop the start', async () => {
    const { failed, calls, main, backup } = await probe((id) => (id.startsWith('claude') ? GOOD : BUSY));
    expect(backup).not.toBe(main);
    expect(failed.map((i) => [i.id, i.level])).toEqual([['R2', 'warn']]);
    expect(failed[0]!.say).toContain('a backup model');
    expect(calls[backup]).toBe(1);
  });
  it('asks the models side by side, and says what it found in their order', async () => {
    const order: string[] = [];
    const { items, main, backup } = await probe((id) => (order.push(id), GOOD));
    expect(new Set(order.slice(0, 2))).toEqual(new Set([main, backup]));
    expect(items.filter((i) => i.id === 'R2').map((i) => i.say)).toEqual([`${main} answers.`, `${backup} answers.`]);
  });
  it('a model that is busy once at the tool test is asked again', async () => {
    const { failed } = await probe((_id, call) => (call === 3 ? BUSY : GOOD));
    expect(failed.filter((i) => i.level === 'block')).toEqual([]);
  });
  it('a main model that stays busy at the tool test blocks and says busy, not that it cannot call tools', async () => {
    const { failed } = await probe((id, call) => (id.startsWith('claude') && call >= 3 ? BUSY : GOOD));
    expect(failed.map((i) => [i.id, i.level])).toEqual([['R3', 'block']]);
    expect(failed[0]!.say).toContain('does not answer: 503');
    expect(failed[0]!.do).toContain('busy');
  });
});
