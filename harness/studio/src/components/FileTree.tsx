/** builds/<app>/live as a tree (WAI-ARIA), with what is new or changed since the page opened. */
import { ChevronRight, File, FileCode2, FileJson, FileText, Folder, FolderOpen } from 'lucide-react';
import { useMemo, useState } from 'react';
import { openFile, setFolder, useFiles, useFileState } from '../editor/watch.ts';
import { type Mark, markedFolders, marksOf } from '../lib/changes.ts';
import { cn } from '../lib/cn.ts';
import { buildTree, isOpen, type TreeNode, treeKey, visibleRows } from '../lib/tree.ts';
import { useUi } from '../lib/ui.ts';
import { Empty, Spinner } from './ui/Button.tsx';

const MARK: Record<Mark, { words: string; look: string }> = {
  N: { words: 'new since you opened Studio', look: 'text-ok-ink bg-ok-tint' },
  M: { words: 'changed since you opened Studio', look: 'text-warn-ink bg-warn-tint' },
};

const iconOf = (name: string) =>
  /\.(tsx?|jsx?|mjs|cjs|css|sql|sh)$/i.test(name) ? FileCode2 : /\.json$/i.test(name) ? FileJson : /\.(md|txt|ya?ml)$/i.test(name) ? FileText : File;

interface Shared {
  chosen: Record<string, boolean>;
  marks: Map<string, Mark>;
  marked: Set<string>;
  current: string | null;
  focus: string;
  setFocus(path: string): void;
}

function Item({ node, depth, at, of, shared }: { node: TreeNode; depth: number; at: number; of: number; shared: Shared }) {
  const open = node.dir && isOpen(node.path, depth, shared.chosen);
  const mark = shared.marks.get(node.path);
  const Icon = node.dir ? (open ? FolderOpen : Folder) : iconOf(node.name);
  const current = !node.dir && shared.current === node.path;
  return (
    <li
      role="treeitem"
      aria-expanded={node.dir ? open : undefined}
      aria-selected={current}
      aria-level={depth + 1}
      aria-posinset={at}
      aria-setsize={of}
      aria-label={mark ? `${node.name}, ${MARK[mark].words}` : node.dir && shared.marked.has(node.path) ? `${node.name}, holds changes` : node.name}
      data-path={node.path}
      tabIndex={shared.focus === node.path ? 0 : -1}
      className="outline-none [&:focus-visible>div]:outline-2 [&:focus-visible>div]:-outline-offset-2 [&:focus-visible>div]:outline-[var(--focus)]"
      onFocus={(e) => { if (e.target === e.currentTarget) shared.setFocus(node.path); }}
    >
      <div
        className={cn('flex h-[26px] cursor-pointer items-center gap-1.5 rounded-md pr-2 t-small select-none', current ? 'bg-row font-semibold text-ink shadow-[var(--paper-lift)]' : 'text-ink-soft hover:bg-hover hover:text-ink')}
        style={{ paddingLeft: 6 + depth * 12 }}
        title={node.path}
        onClick={(e) => {
          shared.setFocus(node.path);
          e.currentTarget.parentElement?.focus();
          if (node.dir) setFolder(node.path, !open);
          else openFile(node.path);
        }}
      >
        {node.dir
          ? <ChevronRight aria-hidden className={cn('h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform', open && 'rotate-90')} />
          : <span aria-hidden className="w-3.5 shrink-0" />}
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 text-ink-faint" />
        <span className="min-w-0 flex-1 truncate">{node.name}</span>
        {mark && <span aria-hidden title={MARK[mark].words} className={cn('grid h-4 w-4 shrink-0 place-items-center rounded-full t-mark text-[10px]', MARK[mark].look)}>{mark}</span>}
        {node.dir && shared.marked.has(node.path) && <span aria-hidden title="Holds changes" className="mr-[5px] h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />}
      </div>
      {open && (
        <ul role="group">
          {node.children.map((child, i) => <Item key={child.path} node={child} depth={depth + 1} at={i + 1} of={node.children.length} shared={shared} />)}
        </ul>
      )}
    </li>
  );
}

export function FileTree() {
  const { data, error, isPending } = useFiles();
  const watch = useFileState((s) => s.watch);
  const chosen = useFileState((s) => s.folders);
  const active = useUi((s) => s.active);
  const [focus, setFocus] = useState('');
  const tree = useMemo(() => buildTree(data?.files ?? []), [data]);
  const marks = useMemo(() => marksOf(watch), [watch]);
  const marked = useMemo(() => markedFolders(marks), [marks]);
  const rows = useMemo(() => visibleRows(tree, chosen), [tree, chosen]);
  const current = active?.startsWith('file:') ? active.slice(5) : null;
  // one line can always be reached with Tab
  const has = (path: string | null) => path !== null && rows.some((r) => r.node.path === path);
  const reachable = has(focus) ? focus : has(current) ? current! : rows[0]?.node.path ?? '';

  if (isPending) return <Empty title="Reading the files"><Spinner /></Empty>;
  if (!data) return <Empty title="The files cannot be read" tone="bad">{error?.message}</Empty>;
  if (!data.live) return <Empty title="No files yet">The app's folder appears when the build writes its first files.</Empty>;
  if (data.files.length === 0) return <Empty title="No files yet">The app's folder is there and still empty.</Empty>;

  const shared: Shared = { chosen, marks, marked, current, focus: reachable, setFocus };
  return (
    <div className="scrollbar-soft h-full overflow-auto p-1.5">
      <ul
        role="tree"
        aria-label="Files of the app"
        onKeyDown={(e) => {
          if (e.altKey || e.ctrlKey || e.metaKey) return;
          const move = treeKey(rows, reachable, e.key);
          if (!move) return;
          e.preventDefault();
          if ('toggle' in move) setFolder(move.toggle, move.open);
          else if ('activate' in move) openFile(move.activate);
          else {
            setFocus(move.focus);
            e.currentTarget.querySelector<HTMLElement>(`[data-path="${CSS.escape(move.focus)}"]`)?.focus();
          }
        }}
      >
        {tree.map((node, i) => <Item key={node.path} node={node} depth={0} at={i + 1} of={tree.length} shared={shared} />)}
      </ul>
      {data.truncated && <p className="px-2 py-2 t-small text-warn-ink">There are more files than are listed here.</p>}
    </div>
  );
}
