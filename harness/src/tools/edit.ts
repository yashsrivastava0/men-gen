/** Exact replacements in one file, all or none. Matching is Pi's, with loose matching off (design 5.3). */
import { readFile } from 'node:fs/promises';
import { sha256, writeAtomic } from '../core/index.ts';
import { fail } from './lib/errors.ts';
import { safeWrite } from './lib/guard.ts';
import { quickText } from './lib/quick.ts';
import { recordWrites } from './lib/record.ts';
import type { Args, Session, ToolSpec } from './lib/types.ts';
import { applyEdits, applyReplacementsToOriginal, lineOf, looseForm, normalizeToLF, splitBom } from './pi/edit-diff.ts';
import type { Edit, TextReplacement } from './pi/edit-diff.ts';
import { withFileMutationQueue } from './pi/file-mutation-queue.ts';

/** Some models send edits as a JSON string, one edit without a list, or oldText beside path. */
export function prepareEdit(input: Args): Args {
  const { oldText, newText, ...rest } = input;
  let edits = rest.edits;
  if (typeof edits === 'string') {
    try { edits = JSON.parse(edits); } catch { /* checkArgs answers */ }
  }
  if (edits && typeof edits === 'object' && !Array.isArray(edits)) edits = [edits];
  if (typeof oldText === 'string' && typeof newText === 'string') edits = [...(Array.isArray(edits) ? edits : []), { oldText, newText }];
  return { ...rest, edits };
}

/** The part of the file most like the text that was not found. */
function nearest(content: string, oldText: string): string {
  const lines = content.split('\n');
  const wanted = normalizeToLF(oldText).split('\n').map((l) => l.trim()).filter(Boolean);
  const pairs = (t: string) => new Set(Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)));
  const first = pairs(wanted[0] ?? '');
  let best = { at: -1, score: 0 };
  for (const [i, line] of lines.entries()) {
    const own = pairs(line.trim());
    if (!own.size || !first.size) continue;
    const same = [...first].filter((p) => own.has(p)).length;
    const score = (2 * same) / (own.size + first.size) + (wanted[1] && lines[i + 1]?.trim() === wanted[1] ? 0.5 : 0);
    if (score > best.score) best = { at: i, score };
  }
  if (best.at < 0 || best.score < 0.4) return 'Nothing in the file looks like it.';
  const loose = looseForm(content).includes(looseForm(oldText)) ? ' The words are there; only spaces, quotes or dashes differ.' : '';
  const shown = lines.slice(best.at, best.at + Math.min(8, Math.max(1, wanted.length)));
  return `Closest, from line ${best.at + 1}:${loose}\n${shown.join('\n')}`;
}

function changedLines(before: string, after: string, replacements: TextReplacement[]): string {
  let shift = 0;
  return replacements.map((r) => {
    const start = r.matchIndex + shift;
    shift += r.newText.length - r.matchLength;
    const [a, b] = [lineOf(after, start), lineOf(after, start + Math.max(0, r.newText.length - 1))];
    return a === b ? `${a}` : `${a}-${b}`;
  }).join(', ');
}

function missFix(s: Session, path: string): string {
  const n = (s.editMisses.get(path) ?? 0) + 1;
  s.editMisses.set(path, n);
  return n === 1 ? 'Copy oldText exactly from the file.' : n === 2 ? 'Read the file again and use a shorter oldText.' : 'Replace the whole file with write, or split it.';
}

export const edit: ToolSpec = {
  name: 'edit',
  description: 'Replace exact text in one file you have read. Each oldText must be in the file exactly once, spaces and line breaks included. All edits are matched against the file as it is before the call; all apply, or none. Example: {"path":"frontend/kit/Button.tsx","edits":[{"oldText":"size={2}","newText":"size={3}"}]}',
  parameters: {
    type: 'object',
    properties: {
      path: { type: 'string', description: 'File to change' },
      edits: {
        type: 'array',
        description: 'One entry for each place. Entries may not overlap.',
        items: { type: 'object', properties: { oldText: { type: 'string', description: 'Exact text, found once' }, newText: { type: 'string', description: 'The text to put there' } }, required: ['oldText', 'newText'] },
      },
    },
    required: ['path', 'edits'],
  },
  mode: 'sequential',
  timeoutMs: 30_000,
  exact: true,
  prepare: prepareEdit,
  async run(input, call, s) {
    const edits = input.edits as Edit[];
    if (!edits.length || edits.some((e) => typeof e.oldText !== 'string' || typeof e.newText !== 'string')) fail('bad_args', 'edits needs entries with oldText and newText, both text', 'Example: [{"oldText":"a","newText":"b"}]');
    const place = await safeWrite(s, input.path);
    return withFileMutationQueue(place.full, async () => {
      const file = await safeWrite(s, input.path); // again: the task may have moved on while this waited
      if (!file.exists) fail('not_found', `there is no file ${file.path}`, 'Make it with write.');
      const bytes = await readFile(file.full);
      if (bytes.subarray(0, 8000).includes(0)) fail('binary', `${file.path} is not a text file`, 'Leave it.');
      const known = s.versions.get(file.path);
      if (known !== sha256(bytes)) fail('stale_file', known ? `${file.path} changed since you read it` : `you have not read ${file.path}`, 'Read it, then edit.');
      const { bom, text } = splitBom(bytes.toString('utf8'));
      const content = normalizeToLF(text);
      const outcome = applyEdits(content, edits);
      if (!outcome.ok) {
        const which = edits.length > 1 ? `edit ${outcome.index + 1}: ` : '';
        const at = outcome.places.length ? ` (lines ${outcome.places.slice(0, 20).join(', ')})` : '';
        const fix = outcome.code === 'no_match' ? `${missFix(s, file.path)} Nothing was changed. ${nearest(content, edits[outcome.index]!.oldText)}`
          : outcome.code === 'many_matches' ? 'Add lines around it until it is there once. Nothing was changed.' : 'Correct the edits. Nothing was changed.';
        fail(outcome.code, `${which}${outcome.why}${at}`, fix);
      }
      const final = bom + (text === content ? outcome.newContent : applyReplacementsToOriginal(text, outcome.replacements));
      const { max_bytes } = s.deps.config.settings.write;
      if (Buffer.byteLength(final) > max_bytes) fail('too_large', `${file.path} would be over ${max_bytes} bytes`, 'Split it into smaller files.');
      call.signal.throwIfAborted();
      await writeAtomic(file.full, final);
      await recordWrites(s, [{ path: file.path, sha256: sha256(final) }]);
      s.editMisses.delete(file.path);
      const n = outcome.replacements.length;
      return { text: `edited ${file.path}: ${n} ${n === 1 ? 'place' : 'places'} (lines ${changedLines(content, outcome.newContent, outcome.replacements)})\n${await quickText(s, file.path)}` };
    });
  },
};
