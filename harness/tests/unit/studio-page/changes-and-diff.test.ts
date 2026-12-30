import { describe, expect, it } from 'vitest';
import { acknowledge, markedFolders, marksOf, newestSource, noWatch, observe, pickEntry } from '../../../studio/src/lib/changes.ts';
import { lineKind, sectionLines, sizeWords, totals } from '../../../studio/src/lib/diff.ts';

const file = (path: string, mtime = 1, size = 10) => ({ path, mtime, size });

describe('new and changed files', () => {
  it('takes the first list as the baseline, then marks what is new or changed until it is looked at', () => {
    const first = observe(noWatch, [file('a.ts'), file('x/b.ts')]);
    expect(first.fresh).toEqual([]);
    expect(marksOf(first.watch).size).toBe(0);
    const next = observe(first.watch, [file('a.ts'), file('x/b.ts', 2), file('x/y/c.ts', 3)]);
    expect(next.fresh.map((f) => f.path)).toEqual(['x/b.ts', 'x/y/c.ts']);
    expect([...marksOf(next.watch)]).toEqual([['x/b.ts', 'M'], ['x/y/c.ts', 'N']]);
    expect([...markedFolders(marksOf(next.watch))].sort()).toEqual(['x', 'x/y']);
    // the same list again: nothing is fresh, the marks stay
    const again = observe(next.watch, [file('a.ts'), file('x/b.ts', 2), file('x/y/c.ts', 3)]);
    expect(again.fresh).toEqual([]);
    expect(marksOf(again.watch).size).toBe(2);
    expect([...marksOf(acknowledge(again.watch, 'x/b.ts')).keys()]).toEqual(['x/y/c.ts']);
  });
  it('marks every file that comes after an empty first list', () => {
    const empty = observe(noWatch, []);
    expect([...marksOf(observe(empty.watch, [file('a.ts')]).watch)]).toEqual([['a.ts', 'N']]);
  });
  it('follows the source file written last', () => {
    expect(newestSource([file('a.ts', 1), file('b.tsx', 5), file('c.png', 9)])?.path).toBe('b.tsx');
    expect(newestSource([file('c.png')])).toBeNull();
  });
  it('opens a screen before the plumbing', () => {
    expect(pickEntry([file('runtime/x.tsx'), file('app/index.tsx'), file('frontend/screens/home.tsx')])).toBe('frontend/screens/home.tsx');
    expect(pickEntry([file('runtime/x.tsx'), file('app/index.tsx')])).toBe('app/index.tsx');
    expect(pickEntry([file('logo.png')])).toBeNull();
  });
});

describe('a patch', () => {
  const patch = 'diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n-x\n+y\ndiff --git a/d/b.ts b/d/b.ts\n';
  it('knows where each file starts and what a line is', () => {
    expect([...sectionLines(patch)]).toEqual([['a.ts', 1], ['d/b.ts', 7]]);
    expect(patch.split('\n').slice(0, 6).map(lineKind)).toEqual(['file', 'file', 'file', 'hunk', 'removed', 'added']);
    expect(lineKind(' same')).toBe('same');
  });
  it('adds up the lines, binary files aside', () => {
    expect(totals([{ added: '2', removed: '1' }, { added: '-', removed: '-' }])).toEqual({ added: 2, removed: 1 });
    expect([sizeWords(12), sizeWords(2048), sizeWords(3 * 1024 * 1024)]).toEqual(['12 B', '2.0 KB', '3.0 MB']);
  });
});
