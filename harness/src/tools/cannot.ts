/** Ends a task that cannot be done. Sent back once when a request would solve it (design 5.3). */
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { changeTask } from './lib/record.ts';
import type { Args, ToolSpec } from './lib/types.ts';

const REASONS = ['missing_from_book', 'needs_shared_part', 'blocked_by_fault', 'unclear', 'impossible'];
const OTHER_NAMES: Record<string, string> = { missing_input: 'missing_from_book', book_impossible: 'impossible', book_contradiction: 'unclear', other: 'unclear' };
const NEEDS_LINE = ['missing_from_book', 'unclear', 'impossible'];

export const cannot: ToolSpec = {
  name: 'cannot',
  description: 'End the task because it cannot be done. Only when nothing else is left: a missing shared part, field, call or text is asked for with request.',
  parameters: {
    type: 'object',
    properties: {
      reason: { type: 'string', enum: REASONS },
      explanation: { type: 'string', description: 'Why, in plain words a user understands' },
      tried: { type: 'string', description: 'What you tried' },
      book_ref: { type: 'string', description: 'The book line it is about, for example SCR-006.t4. Needed unless the reason is needs_shared_part or blocked_by_fault' },
      suggestion: { type: 'string', description: 'What would make it possible' },
    },
    required: ['reason', 'explanation', 'tried'],
  },
  mode: 'sequential',
  timeoutMs: 10_000,
  prepare: (input: Args) => ({ ...input, reason: OTHER_NAMES[String(input.reason)] ?? input.reason }),
  async run(input, _call, s) {
    const task = currentTask(s);
    const reason = str(input.reason);
    const [explanation, tried, book_ref] = [str(input.explanation), str(input.tried), str(input.book_ref)];
    if (!explanation || !tried) fail('bad_args', 'explanation and tried must say something', 'Say why it cannot be done and what you tried.');
    if (NEEDS_LINE.includes(reason) && !book_ref) fail('bad_args', `${reason} needs book_ref`, 'Name the line of the book, for example SCR-006.t4.');
    const mayAsk = s.role.tools.includes('request') && task.requests < s.deps.config.settings.request.max;
    if (!s.cannotRefused && mayAsk && ['needs_shared_part', 'missing_from_book'].includes(reason)) {
      s.cannotRefused = true;
      fail('refused', 'a request may solve this', 'Call request with kind component, field, call or text, or rule_wrong if the book and a rule disagree. If the answer does not help, call cannot again.');
    }
    await changeTask(s, () => ({ outcome: { kind: 'cannot', say: explanation, notes: null, commit: null } }));
    return { text: 'cannot: accepted. The task ends here.', ends: 'cannot', details: { reason, book_ref, tried, suggestion: str(input.suggestion) } };
  },
};
