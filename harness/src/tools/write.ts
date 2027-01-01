/** Makes, replaces or deletes one whole file. The only way to delete (design 5.3). */
import { readFile, rm } from 'node:fs/promises';
import { sha256, writeAtomic } from '../core/index.ts';
import { fail } from './lib/errors.ts';
import { safeWrite } from './lib/guard.ts';
import { quickText } from './lib/quick.ts';
import { recordDelete, recordWrites } from './lib/record.ts';
import { repairArgs, unfence } from './lib/repair.ts';
import { asItStands } from './lib/stands.ts';
import { isStateFile, stateFile } from './lib/state-file.ts';
import type { Args, ToolSpec } from './lib/types.ts';
import { withFileMutationQueue } from './pi/file-mutation-queue.ts';

const LAZY = /^\s*(?:\/\/|\/\*|\{\/\*|#)\s*(?:\.\.\.|…)?\s*(?:the )?(?:rest|remaining|existing|other|previous)\b[^\n]*(?:unchanged|same|as before|here|code)|^\s*(?:\/\/|\/\*|\{\/\*)\s*(?:\.\.\.|…)\s*(?:\*\/\}?)?\s*$/im;

/** the names are put right first, so that the text is found under any of them */
const NAMES = { properties: { path: {}, content: {} } };
/** A file is sent as plain text. What a chat puts around or into it comes off: fences, \\n written as two characters, an object for a JSON file. */
export function prepareWrite(input: Args): Args {
  let { content } = input;
  const path = String(input.path ?? '');
  if (content && typeof content === 'object' && /\.json$/i.test(path)) content = `${JSON.stringify(content, null, 2)}\n`;
  if (typeof content !== 'string') return input;
  if (!/\.(md|txt)$/i.test(path)) content = unfence(content);
  if (/\.tsx?$/i.test(path) && !(content as string).includes('\n') && ((content as string).match(/\\n/g)?.length ?? 0) > 2) {
    content = (content as string).replace(/\\(n|t|"|\\)/g, (_all, c: string) => ({ n: '\n', t: '\t' })[c] ?? c);
  }
  return { ...input, content: (content as string).replace(/\r\n/g, '\n') };
}

export const write: ToolSpec = {
  name: 'write',
  description: 'Make a new file, or replace a whole file you have read. Send the complete text. To change a few places use edit. delete: true removes the file (then leave content out).',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File to write' },
      content: { type: 'string', description: 'The whole text of the file' },
      delete: { type: 'boolean', description: 'true: remove the file' },
    },
    required: ['path'],
  },
  mode: 'sequential',
  timeoutMs: 30_000,
  prepare: (input) => prepareWrite(repairArgs(NAMES, input) as Args),
  async run(input, call, s) {
    const remove = input.delete === true;
    const content = input.content as string | undefined;
    if (!remove && content === undefined) fail('bad_args', 'content is missing', 'Send the whole text of the file, or delete: true.');
    if (remove && content) fail('bad_args', 'content and delete were both given', 'Send only one of them.');
    const { max_bytes } = s.deps.config.settings.write;
    if (content !== undefined && Buffer.byteLength(content) > max_bytes) fail('too_large', `the text is over ${max_bytes} bytes`, 'Split it into smaller files.');
    if (content?.includes('\0')) fail('binary', 'the text holds a zero character', 'Write plain text.');
    const lazy = content?.match(LAZY);
    if (lazy) fail('bad_args', `the text leaves something out ("${lazy[0].trim().slice(0, 60)}")`, 'Write the whole file, or use edit for a few places.');
    const place = await safeWrite(s, input.path);
    return withFileMutationQueue(place.full, async () => {
      const file = await safeWrite(s, input.path);
      if (file.exists) {
        const known = s.versions.get(file.path);
        const bytes = await readFile(file.full);
        // a stub made by code holds nobody's work, so it may be replaced unseen
        if (known !== sha256(bytes) && (known || !s.deps.generators.isStub(bytes.toString('utf8')))) fail('stale_file', known ? `${file.path} changed since you read it` : `${file.path} is there already and you have not read it`, remove ? 'Read it first.' : asItStands(s, file.path, bytes, 'write'));
      } else if (remove) fail('not_found', `there is no file ${file.path}`, 'Nothing to delete.');
      call.signal.throwIfAborted();
      if (remove) {
        await rm(file.full);
        await recordDelete(s, file.path);
        return { text: `deleted ${file.path}` };
      }
      const right = isStateFile(file.path) ? stateFile(content!) : null;
      const final = right?.text ?? content!;
      await writeAtomic(file.full, final);
      await recordWrites(s, [{ path: file.path, sha256: sha256(final) }]);
      const lines = final.split('\n').length - (final.endsWith('\n') ? 1 : 0);
      return { text: `wrote ${file.path}: ${lines} lines${right ? `\n${right.said}` : ''}\n${await quickText(s, file.path)}` };
    });
  },
};
