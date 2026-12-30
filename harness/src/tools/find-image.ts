/** Brings pictures into the app through the picture service and adds them to the task's recorded files. */
import { join } from 'node:path';
import { sha256File } from '../core/index.ts';
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { recordWrites } from './lib/record.ts';
import type { ToolSpec } from './lib/types.ts';

export const find_image: ToolSpec = {
  name: 'find_image',
  description: "Find a photo and save it in the app with its licence. The app's picture style is added to your words. Answers an id to use; never use a web address.",
  parameters: {
    type: 'object',
    properties: {
      query: { type: 'string', description: 'What the photo shows, in English, for example "flat white on a table"' },
      use: { type: 'string', enum: ['hero', 'card', 'avatar', 'empty', 'background'] },
      orientation: { type: 'string', enum: ['landscape', 'portrait', 'square'] },
      count: { type: 'integer', description: '1 to 6; 1 if left out' },
    },
    required: ['query', 'use'],
  },
  mode: 'sequential',
  timeoutMs: 150_000,
  async run(input, call, s) {
    currentTask(s);
    const query = str(input.query);
    if (!query) fail('bad_args', 'query is empty', 'Say what the photo shows.');
    const style = (await s.deps.models.load(s.copy)).look.pictures ?? '';
    const found = await s.deps.pictures.find({
      query, use: str(input.use), ...(str(input.orientation) ? { orientation: str(input.orientation) } : {}),
      count: Math.min(6, Math.max(1, Math.floor(Number(input.count ?? 1)))), style, appDir: s.copy, signal: call.signal,
    });
    await recordWrites(s, await Promise.all(found.files.map(async (path) => ({ path, sha256: await sha256File(join(s.copy, path)) }))));
    return { text: found.text, details: { ok: found.ok, files: found.files } };
  },
};
