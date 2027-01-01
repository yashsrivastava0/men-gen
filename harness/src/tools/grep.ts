/** Searches the text of the copy. Our own search, so it needs no program on the machine and respects what a role may read. */
import { Worker } from 'node:worker_threads';
import { fail } from './lib/errors.ts';
import { matcher, readableFiles } from './lib/find-files.ts';
import type { GrepAnswer, GrepJob } from './lib/grep-worker.ts';
import type { ToolSpec } from './lib/types.ts';

const LIMIT = 100;
const TIME_MS = 20_000;

function search(job: GrepJob, signal: AbortSignal): Promise<GrepAnswer> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./lib/grep-worker.ts', import.meta.url), { workerData: job });
    const end = (finish: () => void) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      void worker.terminate();
      finish();
    };
    const stop = () => end(() => reject(signal.reason));
    const timer = setTimeout(() => end(() => {
      try { fail('timeout', 'the search took too long', 'Use a simpler pattern, or literal: true, and a path.'); } catch (error) { reject(error); }
    }), TIME_MS);
    signal.addEventListener('abort', stop, { once: true });
    worker.once('message', (answer: GrepAnswer) => end(() => resolve(answer)));
    worker.once('error', (error) => end(() => reject(error)));
  });
}

const plain = (text: string): string => text.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');

export const grep: ToolSpec = {
  name: 'grep',
  description: 'Search file contents. Answers "path:line: text", at most 100 matches. Libraries are not searched, unless path is node_modules/<name>.',
  parameters: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'JavaScript regular expression, for one line' },
      path: { type: 'string', description: 'Folder or file to search in; the whole app if left out' },
      glob: { type: 'string', description: 'Only these files, for example *.tsx or shared/calls/**' },
      ignoreCase: { type: 'boolean' },
      literal: { type: 'boolean', description: 'true: pattern is plain text' },
      context: { type: 'integer', description: 'Lines to show around each match, 0 to 10' },
      limit: { type: 'integer', description: 'Most matches, up to 100' },
    },
    required: ['pattern'],
  },
  mode: 'parallel',
  timeoutMs: 30_000,
  exact: true,
  async run(input, call, s) {
    let source = String(input.pattern);
    if (!source) fail('bad_args', 'pattern is empty', 'Give the text to look for.');
    let flags = input.ignoreCase ? 'i' : '';
    if (input.literal) source = plain(source);
    else if (source.startsWith('(?i)')) [source, flags] = [source.slice(4), 'i'];
    let note = '';
    try {
      new RegExp(source, flags);
    } catch { // such as `useCall(`: a piece of code, meant as it is written
      source = plain(source);
      note = '(searched as plain text: the pattern is no regular expression)\n';
    }
    const wanted = input.glob ? matcher(String(input.glob)) : () => true;
    const files = (await readableFiles(s, input.path)).filter((f) => wanted(f.path));
    const limit = Math.min(LIMIT, Math.max(1, Number(input.limit ?? LIMIT)));
    const { rows, matches, cut } = await search({ files, source, flags, context: Math.min(10, Math.max(0, Number(input.context ?? 0))), limit, lineMax: 500 }, call.signal);
    if (!matches) return { text: `${note}no match in ${files.length} files` };
    return { text: `${note}${rows.join('\n')}${cut ? `\n[first ${matches} matches only. Narrow the pattern or give a path]` : ''}` };
  },
};
