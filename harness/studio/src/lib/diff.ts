/** Reading a unified patch: where each file's part starts, and what kind a line is. */

export type LineKind = 'file' | 'hunk' | 'added' | 'removed' | 'same';

export function lineKind(line: string): LineKind {
  if (/^(diff --git |index |--- |\+\+\+ |new file |deleted file |rename |similarity |old mode |new mode |Binary )/.test(line)) return 'file';
  if (line.startsWith('@@')) return 'hunk';
  if (line.startsWith('+')) return 'added';
  if (line.startsWith('-')) return 'removed';
  return 'same';
}

/** path -> the line (from 1) where its part of the patch starts */
export function sectionLines(patch: string): Map<string, number> {
  const at = new Map<string, number>();
  patch.split('\n').forEach((line, i) => {
    const found = /^diff --git a\/.+ b\/(.+)$/.exec(line);
    if (found) at.set(found[1]!, i + 1);
  });
  return at;
}

/** added and removed lines of all files; git says `-` for a binary file */
export function totals(files: readonly { added: string; removed: string }[]): { added: number; removed: number } {
  const sum = (text: string) => (/^\d+$/.test(text) ? Number(text) : 0);
  return files.reduce((t, f) => ({ added: t.added + sum(f.added), removed: t.removed + sum(f.removed) }), { added: 0, removed: 0 });
}

export function sizeWords(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
