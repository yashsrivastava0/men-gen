/** Replacements in one file. Matching is Pi's: exact, else by whole lines whose spaces differ (design 5.3). What does not fit is named, the rest is done. */
import { readFile } from 'node:fs/promises';
import { sha256, writeAtomic } from '../core/index.ts';
import { fail } from './lib/errors.ts';
import { safeWrite } from './lib/guard.ts';
import { quickText } from './lib/quick.ts';
import { recordWrites } from './lib/record.ts';
import { repairArgs } from './lib/repair.ts';
import { asItStands } from './lib/stands.ts';
import { isStateFile, stateFile } from './lib/state-file.ts';
import type { Args, Session, ToolSpec } from './lib/types.ts';
import { applyEdits, applyReplacementsToOriginal, lineOf, looseForm, normalizeToLF, splitBom } from './pi/edit-diff.ts';
import type { Edit, EditOutcome, TextReplacement } from './pi/edit-diff.ts';
import { withFileMutationQueue } from './pi/file-mutation-queue.ts';

/** Some models send edits as a JSON string, one edit without a list, or oldText beside path. */
const ONE_EDIT = { properties: { oldText: { type: 'string' }, newText: { type: 'string' } } };
export function prepareEdit(input: Args): Args {
  const { oldText, newText, ...rest } = repairArgs(ONE_EDIT, input) as Args;
  let edits = rest.edits;
  if (typeof edits === 'string') {
    try { edits = JSON.parse(edits); } catch { /* checkArgs answers */ }
  }
  if (edits && typeof edits === 'object' && !Array.isArray(edits)) edits = [edits];
  if (typeof oldText === 'string' && typeof newText === 'string') edits = [...(Array.isArray(edits) ? edits : []), { oldText, newText }];
  return edits === undefined ? rest : { ...rest, edits };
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
  const shown = lines.slice(best.at, best.at + Math.min(14, Math.max(4, wanted.length + 2)));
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

/** What one edit that did not fit has to hear: where it nearly fits, and what to do. */
function whyNot(content: string, edit: Edit, failed: Extract<EditOutcome, { ok: false }>): string {
  if (failed.code === 'many_matches') {
    const lines = content.split('\n');
    const shown = failed.places.slice(0, 5).map((n) => `\n  line ${n}: ${(lines[n - 2] ?? '').trim().slice(0, 80)} | ${lines[n - 1]!.trim().slice(0, 80)}`).join('');
    return `${failed.why} (lines ${failed.places.slice(0, 20).join(', ')}). Add the line before or after it until it is there once.${shown}`;
  }
  const there = edit.newText.trim().length > 7 ? content.indexOf(normalizeToLF(edit.newText).trim()) : -1;
  if (there >= 0) return `${failed.why}, but newText is there already, at line ${lineOf(content, there)}. If that is the place, this edit is done`;
  return `${failed.why}. Copy oldText from the file as it stands. ${nearest(content, edit.oldText)}`;
}

/** Does every edit that fits; the others are answered one by one. Overlapping or empty edits stop all of them. */
function applyWhatFits(content: string, edits: Edit[]): { outcome: EditOutcome; missed: string[]; code: 'no_match' | 'many_matches' | 'bad_args' } {
  const left = edits.map((e, index) => ({ ...e, index }));
  const missed: string[] = [];
  let code: 'no_match' | 'many_matches' | 'bad_args' = 'no_match';
  for (;;) {
    const outcome = applyEdits(content, left);
    if (outcome.ok || outcome.code === 'bad_args') return { outcome, missed, code };
    const [bad] = left.splice(outcome.index, 1);
    if (!missed.length) code = outcome.code;
    missed.push(`${edits.length > 1 ? `edit ${bad!.index + 1}: ` : ''}${whyNot(content, bad!, outcome)}`);
    if (!left.length) return { outcome, missed, code };
  }
}

export const edit: ToolSpec = {
  name: 'edit',
  description: 'Replace text in one file. Give several places in one call. Each oldText is copied from the file and is there once. All are matched against the file as it is before the call; one that does not fit is named and the others are done. Example: {"path":"frontend/kit/Button.tsx","edits":[{"oldText":"size={2}","newText":"size={3}"}]}',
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
      if (known && known !== sha256(bytes)) fail('stale_file', `${file.path} changed since you read it, so nothing was changed`, asItStands(s, file.path, bytes, 'edit'));
      const { bom, text } = splitBom(bytes.toString('utf8'));
      const content = normalizeToLF(text);
      const { outcome, missed, code } = applyWhatFits(content, edits);
      // a file nobody showed this worker: an exact match proves it knows the text, a near one does not
      if (!known && (!outcome.ok || outcome.loose)) fail('stale_file', `you have not read ${file.path}, and oldText is not in it word for word`, asItStands(s, file.path, bytes, 'edit'));
      if (!outcome.ok) {
        if (outcome.code === 'bad_args') fail('bad_args', outcome.why, outcome.why === 'oldText is empty' ? 'Copy the text to replace into oldText; to make a new file use write. Nothing was changed.' : 'Correct the edits. Nothing was changed.');
        const n = (s.editMisses.get(file.path) ?? 0) + 1;
        s.editMisses.set(file.path, n);
        fail(code, missed.join('\n'), `Nothing was changed.${n > 2 ? ' This is the third miss: replace the whole file with write.' : ''}`);
      }
      const edited = bom + (text === content ? outcome.newContent : applyReplacementsToOriginal(text, outcome.replacements));
      const right = isStateFile(file.path) ? stateFile(edited) : null;
      const final = right?.text ?? edited;
      const { max_bytes } = s.deps.config.settings.write;
      if (Buffer.byteLength(final) > max_bytes) fail('too_large', `${file.path} would be over ${max_bytes} bytes`, 'Split it into smaller files.');
      call.signal.throwIfAborted();
      await writeAtomic(file.full, final);
      await recordWrites(s, [{ path: file.path, sha256: sha256(final) }]);
      s.editMisses.delete(file.path);
      const n = outcome.replacements.length;
      const rest = missed.length ? `\nNOT done, send only these again:\n${missed.join('\n')}` : '';
      return { text: `edited ${file.path}: ${n} ${n === 1 ? 'place' : 'places'} (lines ${changedLines(content, outcome.newContent, outcome.replacements)})${right ? `\n${right.said}` : ''}\n${await quickText(s, file.path)}${rest}` };
    });
  },
};
