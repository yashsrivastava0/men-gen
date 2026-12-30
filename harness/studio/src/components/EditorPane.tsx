/** The middle of the workbench: the open tabs, where the file lies, and what the tab shows. */
import { Eye, FileCode2, GitCompare, LocateFixed, type LucideIcon, Smartphone, X, ChevronRight } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { openFile, seen, useFiles, useFileState } from '../editor/watch.ts';
import { cn } from '../lib/cn.ts';
import { sizeWords } from '../lib/diff.ts';
import { useLive } from '../lib/live.ts';
import { pickEntry } from '../lib/changes.ts';
import { type Tab, tabId, useUi } from '../lib/ui.ts';
import { ScreenDetail } from './ScreenDetail.tsx';
import { Button, Empty, Spinner } from './ui/Button.tsx';

// Monaco is large: the rest of the page paints first
const CodeView = lazy(() => import('./CodeView.tsx'));
const DiffView = lazy(() => import('./DiffView.tsx'));

const ICON: Record<Tab['kind'], LucideIcon> = { file: FileCode2, screen: Smartphone, diff: GitCompare };
const domId = (id: string) => `tab-${id.replace(/[^A-Za-z0-9_-]/g, '_')}`;

function TabBar() {
  const tabs = useUi((s) => s.tabs);
  const active = useUi((s) => s.active);
  const following = useUi((s) => s.follow);
  const preview = useFileState((s) => s.preview);
  const tiles = useLive((s) => s.envelope?.snapshot.tiles);
  const list = useRef<HTMLDivElement>(null);

  const label = (t: Tab): string => {
    if (t.kind === 'screen') return tiles?.find((x) => x.screen === t.id)?.title ?? t.id;
    if (t.kind === 'diff') return `Changes ${t.version}`;
    const name = t.path.slice(t.path.lastIndexOf('/') + 1);
    // two files of one name are told apart by their folder
    const twice = tabs.some((o) => o.kind === 'file' && o.path !== t.path && o.path.endsWith(`/${name}`));
    return twice ? t.path.split('/').slice(-2).join('/') : name;
  };
  const select = (t: Tab) => {
    useUi.getState().select(tabId(t));
    if (t.kind === 'file') seen(t.path);
  };

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  return (
    <div className="flex h-9 shrink-0 items-stretch border-b border-line bg-sunk">
      <div
        ref={list}
        role="tablist"
        aria-label="Open tabs"
        className="flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]"
        onWheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }}
        onKeyDown={(e) => {
          const at = tabs.findIndex((t) => tabId(t) === active);
          if (e.key === 'Delete' || e.key === 'Backspace') {
            if (active) useUi.getState().close(active);
            requestAnimationFrame(() => list.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
            e.preventDefault();
            return;
          }
          const to = e.key === 'ArrowRight' ? (at + 1) % tabs.length : e.key === 'ArrowLeft' ? (at - 1 + tabs.length) % tabs.length
            : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
          const next = to === null ? undefined : tabs[to];
          if (!next) return;
          e.preventDefault();
          select(next);
          document.getElementById(domId(tabId(next)))?.focus();
        }}
      >
        {tabs.map((t) => {
          const id = tabId(t);
          const on = id === active;
          const Icon = ICON[t.kind];
          return (
            <div
              key={id}
              role="presentation"
              className={cn('group relative flex shrink-0 items-center border-r border-line', on ? 'bg-code text-code-ink' : 'text-ink-soft hover:bg-hover')}
              onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
              onAuxClick={(e) => { if (e.button === 1) useUi.getState().close(id); }}
            >
              <button
                type="button"
                role="tab"
                id={domId(id)}
                aria-selected={on}
                aria-controls="editor-panel"
                aria-keyshortcuts="Delete"
                tabIndex={on ? 0 : -1}
                title={t.kind === 'file' ? t.path : label(t)}
                className={cn('flex h-full max-w-56 items-center gap-1.5 pl-3 pr-1 t-small focus-visible:-outline-offset-2', id === preview && 'italic')}
                onClick={() => select(t)}
              >
                <Icon aria-hidden className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span className="truncate">{label(t)}</span>
              </button>
              <button
                type="button"
                aria-hidden
                tabIndex={-1}
                title={`Close ${label(t)}`}
                data-close={id}
                className={cn('mr-1 grid h-5 w-5 place-items-center rounded-full opacity-0 group-hover:opacity-80 hover:!opacity-100', on ? 'opacity-70 hover:bg-code-raised' : 'hover:bg-hover')}
                onClick={() => useUi.getState().close(id)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex items-center border-l border-line px-1.5">
        <button
          type="button"
          aria-pressed={following}
          title={following ? 'Follow is on: the file the harness writes opens by itself' : 'Follow is off: the editor stays where you are'}
          className={cn('flex h-6 items-center gap-1 rounded-full border px-2.5 t-mark transition-colors', following ? 'border-line-strong bg-row text-ink' : 'border-transparent text-ink-faint hover:bg-hover')}
          onClick={() => useUi.getState().set({ follow: !following })}
        >
          <LocateFixed aria-hidden className="h-3.5 w-3.5" />
          {following ? 'Following' : 'Follow'}
        </button>
      </div>
    </div>
  );
}

function Crumbs({ path }: { path: string }) {
  const files = useFiles();
  const file = files.data?.files.find((f) => f.path === path);
  const parts = path.split('/');
  return (
    <div className="flex h-7 shrink-0 items-center gap-3 border-b border-code-line bg-code px-3 t-mark text-code-soft">
      <nav aria-label="File path" className="min-w-0 flex-1">
        <ol className="flex items-center gap-0.5 overflow-hidden whitespace-nowrap">
          {parts.map((part, i) => (
            <li key={parts.slice(0, i + 1).join('/')} className={cn('flex items-center gap-0.5', i === parts.length - 1 && 'min-w-0 text-code-ink')}>
              {i > 0 && <ChevronRight aria-hidden className="h-3 w-3 shrink-0 text-code-faint" />}
              <span className="truncate">{part}</span>
            </li>
          ))}
        </ol>
      </nav>
      {file && <span className="tabular shrink-0 text-code-faint">{sizeWords(file.size)}</span>}
      <span className="flex shrink-0 items-center gap-1 rounded-full border border-code-line px-2 text-code-faint">
        <Eye aria-hidden className="h-3 w-3" /> view only
      </span>
    </div>
  );
}

function Nothing() {
  const files = useFiles();
  const entry = useMemo(() => (files.data ? pickEntry(files.data.files) : null), [files.data]);
  return (
    <Empty title="No file open">
      <p>Pick a file on the left. With Follow on, the file the harness writes opens by itself.</p>
      {entry && <Button look="paper" className="mt-3" onPress={() => openFile(entry)}>Open {entry.slice(entry.lastIndexOf('/') + 1)}</Button>}
    </Empty>
  );
}

export function EditorPane() {
  const tabs = useUi((s) => s.tabs);
  const active = useUi((s) => s.active);
  const tab = tabs.find((t) => tabId(t) === active) ?? null;
  const openPaths = useMemo(() => tabs.flatMap((t) => (t.kind === 'file' ? [t.path] : [])), [tabs]);
  const loading = <div className="grid h-full place-content-center bg-code text-code-soft"><Spinner label="Loading the editor" /></div>;

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <TabBar />
      <div id="editor-panel" role="tabpanel" aria-labelledby={tab ? domId(tabId(tab)) : undefined} className="flex min-h-0 flex-1 flex-col">
        {tab === null && <Nothing />}
        {tab?.kind === 'file' && (
          <>
            <Crumbs path={tab.path} />
            <div className="min-h-0 flex-1">
              <Suspense fallback={loading}><CodeView path={tab.path} openPaths={openPaths} /></Suspense>
            </div>
          </>
        )}
        {tab?.kind === 'screen' && <div className="scrollbar-soft min-h-0 flex-1 overflow-auto"><ScreenDetail key={tab.id} id={tab.id} /></div>}
        {tab?.kind === 'diff' && (
          <div className="min-h-0 flex-1">
            <Suspense fallback={loading}><DiffView key={tab.version} version={tab.version} /></Suspense>
          </div>
        )}
      </div>
    </div>
  );
}
