/** The file list as folders and files, and what the keyboard does in that tree. */
import type { StudioFile } from '../../../src/studio/types.ts';

export interface TreeNode {
  name: string;
  /** relative to live, with `/` */
  path: string;
  dir: boolean;
  children: TreeNode[];
}

/** one line of the tree as it is shown */
export interface Row {
  node: TreeNode;
  depth: number;
  open: boolean;
  parent: string | null;
}

const byKind = (a: TreeNode, b: TreeNode): number =>
  Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name, 'en', { numeric: true });

export function buildTree(files: readonly StudioFile[]): TreeNode[] {
  const top: TreeNode[] = [];
  const dirs = new Map<string, TreeNode>();
  const folder = (path: string): TreeNode[] => {
    if (path === '') return top;
    let node = dirs.get(path);
    if (!node) {
      const cut = path.lastIndexOf('/');
      node = { name: path.slice(cut + 1), path, dir: true, children: [] };
      dirs.set(path, node);
      folder(path.slice(0, Math.max(0, cut))).push(node);
    }
    return node.children;
  };
  for (const file of files) {
    const cut = file.path.lastIndexOf('/');
    folder(file.path.slice(0, Math.max(0, cut))).push({ name: file.path.slice(cut + 1), path: file.path, dir: false, children: [] });
  }
  const sort = (nodes: TreeNode[]): TreeNode[] => {
    nodes.sort(byKind);
    for (const n of nodes) sort(n.children);
    return nodes;
  };
  return sort(top);
}

/** the folders a path lies in, outermost first */
export function ancestors(path: string): string[] {
  const parts = path.split('/').slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
}

/** what the person opened or closed wins; otherwise the top folders are open */
export const isOpen = (path: string, depth: number, chosen: Readonly<Record<string, boolean>>): boolean => chosen[path] ?? depth === 0;

export function visibleRows(nodes: readonly TreeNode[], chosen: Readonly<Record<string, boolean>>, depth = 0, parent: string | null = null): Row[] {
  return nodes.flatMap((node) => {
    const open = node.dir && isOpen(node.path, depth, chosen);
    const row: Row = { node, depth, open, parent };
    return open ? [row, ...visibleRows(node.children, chosen, depth + 1, node.path)] : [row];
  });
}

export type TreeMove =
  | { focus: string }
  | { toggle: string; open: boolean }
  | { activate: string };

/** The keys of a WAI-ARIA tree. null: the key is not the tree's. */
export function treeKey(rows: readonly Row[], at: string, key: string): TreeMove | null {
  const i = Math.max(0, rows.findIndex((r) => r.node.path === at));
  const row = rows[i];
  if (!row) return null;
  const go = (j: number): TreeMove => ({ focus: rows[Math.max(0, Math.min(rows.length - 1, j))]!.node.path });
  switch (key) {
    case 'ArrowDown': return go(i + 1);
    case 'ArrowUp': return go(i - 1);
    case 'Home': return go(0);
    case 'End': return go(rows.length - 1);
    case 'ArrowRight':
      if (!row.node.dir) return { focus: row.node.path };
      if (!row.open) return { toggle: row.node.path, open: true };
      return row.node.children.length ? go(i + 1) : { focus: row.node.path };
    case 'ArrowLeft':
      if (row.open) return { toggle: row.node.path, open: false };
      return { focus: row.parent ?? row.node.path };
    case 'Enter':
    case ' ':
      return row.node.dir ? { toggle: row.node.path, open: !row.open } : { activate: row.node.path };
    default: {
      if (key.length !== 1) return null;
      // type a letter: the next line that starts with it
      const letter = key.toLowerCase();
      const next = [...rows.slice(i + 1), ...rows.slice(0, i + 1)].find((r) => r.node.name.toLowerCase().startsWith(letter));
      return next ? { focus: next.node.path } : null;
    }
  }
}
