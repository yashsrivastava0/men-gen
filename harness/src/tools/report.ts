/** One finding of the reviewer, with the last picture it saw. A finding is for the fixer, not a veto (design 7.19). */
import type { Finding } from '../contracts/index.ts';
import { newId } from '../core/index.ts';
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { questionKey, questionsOf } from './lib/review-questions.ts';
import { screenOf } from './lib/screens.ts';
import type { ToolSpec } from './lib/types.ts';

export const report: ToolSpec = {
  name: 'report',
  description: 'Save one finding for one question. blocks: a person cannot finish the task. hurts: it works but is worse for it. taste: an opinion. Look at the screen first: the last picture goes with it.',
  parameters: {
    type: 'object',
    properties: {
      question: { type: 'string', description: 'Number of the question it answers' },
      screen: { type: 'string', description: 'Screen ID' },
      where: { type: 'string', description: 'Element ID or area' },
      weight: { type: 'string', enum: ['blocks', 'hurts', 'taste'] },
      note: { type: 'string', description: 'What is wrong and what would be better' },
    },
    required: ['question', 'screen', 'weight', 'note'],
  },
  mode: 'sequential',
  timeoutMs: 10_000,
  prepare: (input) => ({ ...input, question: input.question === undefined ? undefined : String(input.question) }),
  async run(input, _call, s) {
    const question = questionKey(input.question);
    const known = questionsOf(s.deps.state.task(s.taskId));
    if (!known.includes(question)) fail('bad_args', `there is no question ${question}`, `Use one of ${known.join(', ')}.`);
    if (!str(input.note)) fail('bad_args', 'note is empty', 'Say what is wrong and what would be better.');
    const screen = screenOf(s, await s.deps.models.load(s.copy), input.screen);
    const weight = str(input.weight) as Finding['weight'];
    await s.deps.state.saveFinding({ id: newId('fnd'), screen, where: str(input.where) || null, question, weight, note: str(input.note), shot: s.lastShot, status: 'open' });
    s.reported.push({ question, screen });
    return { text: `report: finding ${s.reported.length} saved (${weight}, ${screen})` };
  },
};
