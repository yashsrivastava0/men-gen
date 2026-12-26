/**
 * Exact text replacement that keeps line endings.
 * Copied from Pi 1.12.0 (MIT, see LICENSE): packages/coding-agent/src/core/tools/edit-diff.ts.
 * Changed: loose matching is switched off (it only helps to explain a miss), errors carry our codes, diff display removed.
 */
export interface Edit { oldText: string; newText: string }
export interface TextReplacement { matchIndex: number; matchLength: number; newText: string }
export type EditOutcome =
  | { ok: true; newContent: string; replacements: TextReplacement[] }
  | { ok: false; code: 'no_match' | 'many_matches' | 'bad_args'; index: number; places: number[]; why: string };

export function splitBom(content: string): { bom: string; text: string } {
  return content.startsWith('\uFEFF') ? { bom: '\uFEFF', text: content.slice(1) } : { bom: '', text: content };
}

export function normalizeToLF(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

function lineEndingAt(content: string, offset: number): '\r\n' | '\n' | '\r' {
  let feed = content.indexOf('\n', offset);
  if (feed === -1) feed = content.lastIndexOf('\n', offset);
  if (feed === -1) return content.includes('\r') ? '\r' : '\n';
  return content[feed - 1] === '\r' ? '\r\n' : '\n';
}

/** Puts replacements found in the LF text into the original text; every other byte stays as it was. */
export function applyReplacementsToOriginal(original: string, replacements: TextReplacement[]): string {
  let crlfBefore = 0;
  let nextCrlf = original.indexOf('\r\n');
  const toOriginal = (offset: number): number => {
    while (nextCrlf !== -1 && nextCrlf - crlfBefore < offset) {
      crlfBefore++;
      nextCrlf = original.indexOf('\r\n', nextCrlf + 2);
    }
    return offset + crlfBefore;
  };
  const parts: string[] = [];
  let endsWithCr = false;
  const push = (part: string): void => {
    if (part.length === 0) return;
    if (endsWithCr && part[0] === '\n') parts.push('\n'); // a kept lone CR must not merge with a new LF
    parts.push(part);
    endsWithCr = part.at(-1) === '\r';
  };
  let position = 0;
  for (const r of replacements) {
    const start = toOriginal(r.matchIndex);
    push(original.slice(position, start));
    const ending = lineEndingAt(original, start);
    push(ending === '\n' ? r.newText : r.newText.replaceAll('\n', ending));
    position = toOriginal(r.matchIndex + r.matchLength);
  }
  push(original.slice(position));
  return parts.join('');
}

/** Pi's loose form of a text. Here it only tells the model why an exact match missed. */
export function looseForm(text: string): string {
  return text.normalize('NFKC').split('\n').map((l) => l.trimEnd()).join('\n')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'").replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u00A0\u2002-\u200A\u202F\u205F\u3000]/g, ' ');
}

export function lineOf(text: string, offset: number): number {
  let line = 1;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) line++;
  return line;
}

/** Every edit is matched against the same LF text. All of them apply, or none. */
export function applyEdits(content: string, edits: Edit[]): EditOutcome {
  const matched: (TextReplacement & { index: number })[] = [];
  for (const [index, edit] of edits.entries()) {
    const oldText = normalizeToLF(edit.oldText);
    if (!oldText) return { ok: false, code: 'bad_args', index, places: [], why: 'oldText is empty' };
    const places: number[] = [];
    for (let at = content.indexOf(oldText); at !== -1; at = content.indexOf(oldText, at + 1)) places.push(at);
    if (places.length === 0) return { ok: false, code: 'no_match', index, places, why: 'oldText is not in the file' };
    if (places.length > 1) return { ok: false, code: 'many_matches', index, places: places.map((p) => lineOf(content, p)), why: `oldText is there ${places.length} times` };
    matched.push({ index, matchIndex: places[0]!, matchLength: oldText.length, newText: normalizeToLF(edit.newText) });
  }
  matched.sort((a, b) => a.matchIndex - b.matchIndex);
  for (let i = 1; i < matched.length; i++) {
    const [a, b] = [matched[i - 1]!, matched[i]!];
    if (a.matchIndex + a.matchLength > b.matchIndex) return { ok: false, code: 'bad_args', index: b.index, places: [], why: `edits ${a.index + 1} and ${b.index + 1} overlap` };
  }
  let newContent = content;
  for (const r of matched.toReversed()) newContent = newContent.slice(0, r.matchIndex) + r.newText + newContent.slice(r.matchIndex + r.matchLength);
  if (newContent === content) return { ok: false, code: 'bad_args', index: 0, places: [], why: 'the new text equals the old text, so nothing would change' };
  return { ok: true, newContent, replacements: matched };
}
