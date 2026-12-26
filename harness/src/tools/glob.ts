/** Finds files by name. */
import { fail } from './lib/errors.ts';
import { matcher, readableFiles } from './lib/find-files.ts';
import type { ToolSpec } from './lib/types.ts';

const LIMIT = 1000;

export const glob: ToolSpec = {
  name: 'glob',
  description: 'Find files by name. Answers sorted paths, one a line. A pattern without "/" matches the file name in any folder.',
  parameters: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'For example *.tsx or shared/calls/**/*.ts' },
      path: { type: 'string', description: 'Folder to look in; the whole app if left out' },
      limit: { type: 'integer', description: 'Most paths, up to 1000' },
    },
    required: ['pattern'],
  },
  mode: 'parallel',
  timeoutMs: 30_000,
  async run(input, _call, s) {
    if (!String(input.pattern)) fail('bad_args', 'pattern is empty', 'Use for example *.tsx.');
    const match = matcher(String(input.pattern));
    const base = input.path ? `${String(input.path).replace(/^\.\//, '').replace(/\/$/, '')}/` : '';
    const found = (await readableFiles(s, input.path)).map((f) => f.path).filter((p) => match(p) || (base && p.startsWith(base) && match(p.slice(base.length))));
    const limit = Math.min(LIMIT, Math.max(1, Number(input.limit ?? LIMIT)));
    if (!found.length) return { text: 'no file matches' };
    return { text: `${found.slice(0, limit).join('\n')}${found.length > limit ? `\n[${found.length - limit} more. Narrow the pattern]` : ''}` };
  },
};
