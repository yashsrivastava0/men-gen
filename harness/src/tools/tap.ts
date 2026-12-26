/** Uses the running app like a person: press, type, swipe. State stays between calls (design 5.3). */
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { starts, testsDirOf, within } from './lib/limit.ts';
import { screenOf } from './lib/screens.ts';
import { cap } from './lib/text.ts';
import type { ToolSpec } from './lib/types.ts';

const ACTIONS = ['press', 'type', 'swipe', 'scroll', 'back', 'wait'] as const;

export const tap: ToolSpec = {
  name: 'tap',
  description: 'Do one thing in the running app and read what changed. The app keeps its state between calls; giving state starts it again there. Example: {"action":"press","id":"SCR-006:pay"}',
  parameters: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ACTIONS },
      id: { type: 'string', description: 'Element ID; needed for press and type' },
      text: { type: 'string', description: 'What to type' },
      direction: { type: 'string', enum: ['up', 'down', 'left', 'right'], description: 'For swipe and scroll' },
      screen: { type: 'string', description: 'Open this screen first' },
      state: { type: 'string', description: 'Start again in this starting state' },
    },
    required: ['action'],
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const action = str(input.action) as (typeof ACTIONS)[number];
    if (['press', 'type'].includes(action) && !str(input.id)) fail('bad_args', `${action} needs id`, 'Give the element ID that look shows.');
    if (action === 'type' && typeof input.text !== 'string') fail('bad_args', 'type needs text', 'Say what to type.');
    if (['swipe', 'scroll'].includes(action) && !str(input.direction)) fail('bad_args', `${action} needs direction`, 'Use up, down, left or right.');
    const model = await s.deps.models.load(s.copy);
    const screen = input.screen === undefined ? undefined : screenOf(s, model, input.screen);
    const result = await within(900_000, call.signal, () => s.deps.trials.tap({
      task: s.deps.state.task(s.taskId), model, testsDir: testsDirOf(s), action,
      ...(str(input.id) ? { id: str(input.id) } : {}), ...(typeof input.text === 'string' ? { text: input.text } : {}),
      ...(str(input.direction) ? { direction: str(input.direction) } : {}), ...(screen ? { screen } : {}), ...(str(input.state) ? { state: str(input.state) } : {}),
    }));
    return { text: await cap(s, starts('tap', result.text, result.ok ? action : `${action} failed`)) };
  },
};
