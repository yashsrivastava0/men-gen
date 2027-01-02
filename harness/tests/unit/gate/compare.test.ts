/** A second model compares the money, permission and saved-data tests with their book lines (design 7.7 step 7, B9). */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { checklist } from '../../../src/checks/checklist.ts';
import type { AppModel, ModelPort, ScreenModel } from '../../../src/contracts/index.ts';
import { HarnessError, systemClock } from '../../../src/core/index.ts';
import { createGate, type GateDeps } from '../../../src/gate/index.ts';
import { answerOf } from '../../../src/gate/judge/compare.ts';
import { createModelPort, createPracticeModel, type PracticeRequest } from '../../../src/models/index.ts';
import { fakeState, testConfig } from '../models/helpers.ts';
import { world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git

const screen = (id: string, more: Partial<ScreenModel> = {}): ScreenModel => ({
  id, main: id === 'SCR-1', opened_from: [], modes: {}, parts: {}, inputs: {}, actions: {}, moments: {}, tests: {},
  order: { parts: [], inputs: [], actions: [] }, ...more,
}) as unknown as ScreenModel;
const line = (given: string, when: string, then: string) => ({ given, when, then, rules: [] });
const model = {
  screens: Object.fromEntries(['SCR-1', 'SCR-2', 'SCR-3', 'SCR-4', 'SCR-5'].map((id) => [id, screen(id, id === 'SCR-1'
    ? { tests: { t1: line('a box costs 12', 'she pays', 'the fee of 12 is charged'), t2: line('the list is open', 'she looks', 'the boxes are listed') } }
    : {})])),
  roles: {}, rules: {}, calls: {}, journeys: {}, removed: [],
} as unknown as AppModel;

const SPEC = "test('SCR-1.t1 pays', async () => { await expect(phone.id('SCR-1')).toContainText('21'); });\n";

let w: World;
let asked: PracticeRequest[];
beforeEach(async () => { w = await world(); asked = []; });
afterEach(async () => { await w.clean(); });

/** The real model port; the practice model answers. */
function second(reply: string): ModelPort['ask'] {
  return createModelPort({
    config: testConfig(), state: fakeState().state, clock: systemClock, env: {},
    practice: createPracticeModel((r) => { asked.push(r); return { text: reply }; }),
  }).ask;
}
function judging(ask: ModelPort['ask'] | undefined, spec = SPEC) {
  w.mem.build.id = 'bld_1'; // the port writes the build on its spend line
  const deps = { ...w.deps, checks: { ...w.deps.checks, checklist }, models: { ...w.deps.models, load: async () => model }, ...(ask ? { ask } : {}) } as GateDeps;
  const gate = createGate(deps);
  return async () => {
    const t = await w.task('SCR-1', { 'tests/SCR-1/screen.spec.ts': spec }, { role: 'test-writer', lease: ['tests/SCR-1/'] });
    return { t, verdict: await gate.submit(t.id) };
  };
}
const text = (r: PracticeRequest): string => JSON.stringify(r.messages);

describe('a line for two buttons, of which one calls no server', () => {
  test('is not told to the second model as a line without a server call', async () => {
    const two = { ...model, screens: { ...model.screens, 'SCR-1': screen('SCR-1', {
      actions: { ask: { label: 'Cancel order', does: 'Opens the question.', call: '', failures: {}, other_ways: [] }, yes: { label: 'Yes', does: 'Cancels the order.', call: 'cancelOrder', failures: {}, other_ways: [] } } as unknown as ScreenModel['actions'],
      tests: { t1: line('a box costs 12', '“Cancel order” and then “Yes” are pressed', 'the fee of 12 is charged') },
    }) } } as AppModel;
    const gate = createGate({ ...w.deps, checks: { ...w.deps.checks, checklist: () => checklist(two) }, models: { ...w.deps.models, load: async () => two }, ask: second('yes') } as GateDeps);
    w.mem.build.id = 'bld_1';
    const t = await w.task('SCR-1', { 'tests/SCR-1/screen.spec.ts': SPEC }, { role: 'test-writer', lease: ['tests/SCR-1/'] });
    expect(checklist(two).find((r) => r.item === 'SCR-1.t1')!.tags).toContain('no server call'); // it must be tested all the same
    await gate.submit(t.id);
    expect(text(asked[0]!)).toContain('SCR-1.t1 (money');
    expect(text(asked[0]!)).not.toContain('no server call');
  });
});

describe('a test writer’s money test', () => {
  test('that expects another amount than the book is sent back with the difference', async () => {
    const { t, verdict } = await judging(second('WRONG SCR-1.t1: the test expects 21, the book says 12'))();
    expect([verdict.verdict, t.done_failures, w.calls.moves]).toEqual(['fail', 1, 0]);
    expect(verdict.text).toContain('the test expects 21, the book says 12');
    expect(asked.map((r) => [r.job, r.tools.length])).toEqual([['test-compare', 0]]);
    expect(text(asked[0]!)).toContain('the fee of 12 is charged'); // the book line
    expect(text(asked[0]!)).toContain("toContainText('21')"); // the test
    expect(text(asked[0]!)).not.toContain('the boxes are listed'); // no money, permission or saved data in that line
  });
  test('that the second model agrees with is published', async () => {
    const { verdict } = await judging(second('yes'))();
    expect([verdict.verdict, w.calls.moves, asked.length]).toEqual(['pass', 1, 1]);
  });
  test('is not passed on an answer nobody can read', async () => {
    const { verdict } = await judging(second('These look mostly fine to me.'))();
    expect([verdict.verdict, w.calls.moves, asked.length]).toEqual(['did-not-run', 0, 2]); // asked once more, in plainer words
    expect(text(asked[1]!)).toContain('nothing else');
  });
  test('an empty answer is asked once more, and the second answer counts', async () => {
    let n = 0;
    const ask = (async (_job: unknown, _who: unknown, prompt: { user: string }) => {
      n += 1;
      if (n === 1) throw new HarnessError('model', 'The model did not answer the question for test-compare: the answer was empty');
      expect(prompt.user).toContain('nothing else');
      return { text: 'yes', cost_micro_usd: 0 };
    }) as ModelPort['ask'];
    expect([(await judging(ask)()).verdict.verdict, n]).toEqual(['pass', 2]);
  });
  test('two empty answers are said as not run, and an empty purse is not asked twice', async () => {
    for (const [code, times] of [['model', 2], ['budget', 1]] as const) {
      let n = 0;
      const { verdict } = await judging((async () => { n += 1; throw new HarnessError(code, 'the answer was empty'); }) as ModelPort['ask'])();
      expect([verdict.verdict, n]).toEqual(['did-not-run', times]);
      expect(verdict.text).toContain('the answer was empty');
    }
  });
  test('the answer of a talkative model is read only where it is clear', () => {
    const ids = new Set(['SCR-1.t1']);
    expect(answerOf('I compared every line.\n\n**yes**', ids)).toEqual([]);
    expect(answerOf('- **WRONG** `SCR-1.t1`: expects 21', ids)).toHaveLength(1);
    for (const unclear of ['yes, but the fee is off', 'yes\nThe fee is off.', 'WRONG SCR-9.t9: no such line\nyes', 'no']) expect(answerOf(unclear, ids), unclear).toBeNull();
  });
  test('is not passed when no second model is connected', async () => {
    const { verdict } = await judging(undefined)();
    expect([verdict.verdict, w.calls.moves]).toEqual(['did-not-run', 0]);
    expect(verdict.text).toContain('second model');
  });
  test('costs no model call when no tagged line is named', async () => {
    const { verdict } = await judging(second('yes'), "test('SCR-1.t2 lists', async () => {});\n")();
    expect([verdict.verdict, asked.length]).toEqual(['pass', 0]);
  });
});
