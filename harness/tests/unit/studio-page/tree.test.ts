import { describe, expect, it } from 'vitest';
import { ancestors, buildTree, treeKey, visibleRows } from '../../../studio/src/lib/tree.ts';

const files = ['package.json', 'app/index.tsx', 'app/_layout.tsx', 'frontend/screens/file10.tsx', 'frontend/screens/file2.tsx', 'frontend/a.ts']
  .map((path) => ({ path, size: 1, mtime: 1 }));
const tree = buildTree(files);
const paths = (chosen: Record<string, boolean> = {}) => visibleRows(tree, chosen).map((r) => r.node.path);

describe('the file tree', () => {
  it('puts folders first, names in number order, and opens the top folders one level', () => {
    expect(paths()).toEqual(['app', 'app/_layout.tsx', 'app/index.tsx', 'frontend', 'frontend/screens', 'frontend/a.ts', 'package.json']);
  });
  it('keeps what the person opened or closed', () => {
    expect(paths({ app: false, 'frontend/screens': true })).toEqual(['app', 'frontend', 'frontend/screens', 'frontend/screens/file2.tsx', 'frontend/screens/file10.tsx', 'frontend/a.ts', 'package.json']);
    expect(ancestors('frontend/screens/file2.tsx')).toEqual(['frontend', 'frontend/screens']);
  });
  it('answers the keys of a tree', () => {
    const rows = visibleRows(tree, {});
    expect(treeKey(rows, 'app', 'ArrowDown')).toEqual({ focus: 'app/_layout.tsx' });
    expect(treeKey(rows, 'app', 'ArrowUp')).toEqual({ focus: 'app' });
    expect(treeKey(rows, 'app', 'End')).toEqual({ focus: 'package.json' });
    expect(treeKey(rows, 'app', 'ArrowLeft')).toEqual({ toggle: 'app', open: false });
    expect(treeKey(rows, 'app/index.tsx', 'ArrowLeft')).toEqual({ focus: 'app' });
    expect(treeKey(rows, 'frontend/screens', 'ArrowRight')).toEqual({ toggle: 'frontend/screens', open: true });
    expect(treeKey(rows, 'app', 'ArrowRight')).toEqual({ focus: 'app/_layout.tsx' });
    expect(treeKey(rows, 'app/index.tsx', 'Enter')).toEqual({ activate: 'app/index.tsx' });
    expect(treeKey(rows, 'app', 'p')).toEqual({ focus: 'package.json' });
    expect(treeKey(rows, 'app', 'Tab')).toBeNull();
    expect(treeKey([], '', 'ArrowDown')).toBeNull();
  });
});
