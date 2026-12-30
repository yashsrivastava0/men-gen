/** Asks the person and waits without a limit. The question is saved, so after a restart it is not asked twice (design 5.3, 8). */
import type { QuestionRecord } from '../contracts/index.ts';
import { newId } from '../core/index.ts';
import { list, str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { changeTask } from './lib/record.ts';
import type { Session, ToolSpec } from './lib/types.ts';

const LOOK_AGAIN_MS = 2000; // in case an answer was saved without an event

function answered(s: Session, id: string, signal: AbortSignal): Promise<string> {
  const { state } = s.deps;
  return new Promise((resolve, reject) => {
    const end = (finish: () => void) => { clearInterval(timer); off(); signal.removeEventListener('abort', stop); finish(); };
    const look = () => {
      const answer = state.questions().find((q) => q.id === id)?.answer;
      if (answer !== null && answer !== undefined) end(() => resolve(answer));
    };
    const stop = () => end(() => reject(signal.reason));
    const timer = setInterval(look, LOOK_AGAIN_MS);
    const off = state.subscribe(() => queueMicrotask(look));
    signal.addEventListener('abort', stop, { once: true });
    look();
  });
}

export const ask_user: ToolSpec = {
  name: 'ask_user',
  description: 'Ask the user one question they can answer without knowing code, with 2 to 4 options, your advice first. They may also type their own answer. Only for what the book and the wish leave open.',
  parameters: {
    type: 'object',
    properties: { question: { type: 'string' }, options: { type: 'array', items: { type: 'string' }, description: '2 to 4 short answers, the one you advise first' } },
    required: ['question', 'options'],
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const task = currentTask(s);
    const text = str(input.question);
    const options = [...new Set(list(input.options))];
    if (!text) fail('bad_args', 'question is empty', 'Ask one plain question.');
    if (options.length < 2 || options.length > 4) fail('bad_args', 'options needs 2 to 4 different answers', 'Put the one you advise first.');
    const { state, clock } = s.deps;
    let question = state.questions().find((q) => q.task === task.id && q.text === text);
    if (!question) {
      question = { id: newId('req'), task: task.id, text, options, answer: null, asked: clock.now().toISOString(), answered: null } satisfies QuestionRecord;
      await state.saveQuestion(question);
      state.emit('question.asked', { id: question.id, text, options }, { task: task.id });
      await state.say({ from: 'harness', text, question: question.id, options, ...(task.change ? { change: task.change } : {}) });
    }
    const { id } = question;
    if (question.answer === null) await changeTask(s, () => ({ status: 'needs_user', step: 'waiting for you', waiting_on: id }));
    try {
      return { text: `ask_user: the user chose "${await answered(s, id, call.signal)}"` };
    } finally {
      if (!call.signal.aborted) await changeTask(s, (now) => (now.status === 'needs_user' && now.waiting_on === id ? { status: 'running', step: 'building', waiting_on: null } : {}));
    }
  },
};
