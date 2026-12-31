/** Requirement 15: a model call's line in the build log names the screen, the worker and the try. */
import { normalizeContext } from '@earendil-works/pi-ai';
import type { Api, AssistantMessageEventStream, Model, TranscriptContext } from '@earendil-works/pi-ai';
import { expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { FakeClock } from '../../../src/core/index.ts';
import { createModelPort } from '../../../src/models/index.ts';
import { fakeState, testConfig, until, who } from './helpers.ts';

async function lineOf(task: Partial<TaskRecord> | null): Promise<Record<string, unknown>> {
  const clock = new FakeClock();
  const fake = fakeState();
  if (task) fake.tasks.push({ id: 'tsk_1', screens: [], done_failures: 0, ...task } as TaskRecord);
  const port = createModelPort({ config: testConfig(), state: fake.state, clock, env: {} });
  const s = port.streamFor(port.resolve('screen'), who());
  const stream = (s.streamFn as (m: Model<Api>, c: TranscriptContext) => AssistantMessageEventStream)(s.model as Model<Api>, normalizeContext({ systemPrompt: 'x', messages: [] }));
  await until(clock, stream.result(), 100);
  return fake.logs.find((l) => l['kind'] === 'model')!;
}

it('names the screen, the role and the try of its task', async () => {
  expect(await lineOf({ screen: 'SCR-006', done_failures: 2 })).toMatchObject({ role: 'screen', task: 'tsk_1', screen: 'SCR-006', try: 3 });
  expect(await lineOf({ screen: null, screens: ['SCR-001', 'SCR-002'] })).toMatchObject({ screens: ['SCR-001', 'SCR-002'], try: 1 });
  expect(await lineOf(null)).not.toHaveProperty('screen');
});
