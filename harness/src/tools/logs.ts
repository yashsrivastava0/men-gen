/** The logs of this task's own trial. */
import { str } from './lib/args.ts';
import { cap } from './lib/text.ts';
import type { ToolSpec } from './lib/types.ts';

export const logs: ToolSpec = {
  name: 'logs',
  description: 'Read the logs of your running copy, errors first, from where the last call stopped. Run try, look or tap before it.',
  parameters: {
    type: 'object',
    properties: {
      source: { type: 'string', enum: ['server', 'console', 'app', 'bundler', 'build'] },
      contains: { type: 'string', description: 'Only lines with this text' },
      request_id: { type: 'string', description: 'Only lines of this request' },
      lines: { type: 'integer', description: 'Most lines, up to 100' },
    },
    required: ['source'],
  },
  mode: 'sequential',
  timeoutMs: 10_000,
  async run(input, _call, s) {
    const text = await s.deps.trials.logs(s.deps.state.task(s.taskId), {
      source: str(input.source), lines: Math.min(100, Math.max(1, Number(input.lines ?? 100))),
      ...(str(input.contains) ? { contains: str(input.contains) } : {}), ...(str(input.request_id) ? { request_id: str(input.request_id) } : {}),
    });
    return { text: await cap(s, text || `${str(input.source)}: nothing new`) };
  },
};
