/** Builds and runs this copy by itself, with the tests of live (design 5.3). */
import { list, str } from './lib/args.ts';
import { starts, testsDirOf, within } from './lib/limit.ts';
import { cap } from './lib/text.ts';
import type { ToolSpec } from './lib/types.ts';

export const try_: ToolSpec = {
  name: 'try',
  description: 'Build and run your copy of the app and run the tests of your screens. Answers which failed, what was expected and what was there. Slow: correct what check says first.',
  parameters: {
    type: 'object',
    properties: {
      tests: { type: 'string', enum: ['all', 'none'], description: 'none: only build, open the screens and read the console' },
      only: { type: 'array', items: { type: 'string' }, description: 'Only these tests, for example SCR-006.t4' },
    },
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const task = s.deps.state.task(s.taskId);
    for (const file of task.files.filter((f) => f.action === 'write' && /\.tsx?$/.test(f.path))) {
      const problem = (await s.deps.checks.quick(s.copy, file.path))[0];
      if (problem) return { text: `try: did-not-run. ${file.path}${problem.line ? ` line ${problem.line}` : ''}: ${problem.message}\nCorrect it, then try again.`, error: 'refused' };
    }
    const only = list(input.only);
    const model = await s.deps.models.load(s.copy);
    // the trial waits for a free slot itself, so the limit leaves room for that
    const result = await within(1_800_000, call.signal, (signal) => s.deps.trials.try({ task, testsDir: testsDirOf(s), model, tests: str(input.tests) === 'none' ? 'none' : 'all', ...(only.length ? { only } : {}), signal }));
    return { text: await cap(s, starts('try', result.text, result.verdict)), details: { verdict: result.verdict } };
  },
};
