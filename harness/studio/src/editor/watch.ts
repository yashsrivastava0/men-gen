/**
 * The files of the running build: one query, the marks since the page opened, which folders are open, and
 * Follow (show the file the harness wrote last). `useWatch` runs once, in the sidebar, which is always there.
 */
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { create } from 'zustand';
import { getFiles } from '../lib/api.ts';
import { acknowledge, newestSource, noWatch, observe, pickEntry, marksOf, type Watch } from '../lib/changes.ts';
import { useLive } from '../lib/live.ts';
import { ancestors } from '../lib/tree.ts';
import { tabId, useUi } from '../lib/ui.ts';
import { working } from '../lib/words.ts';

interface Files {
  watch: Watch;
  /** folders the person (or the open file) opened or closed */
  folders: Record<string, boolean>;
  /** the tab Follow opened and may replace; a click on it keeps it */
  preview: string | null;
}

export const useFileState = create<Files>(() => ({ watch: noWatch, folders: {}, preview: null }));

export const setFolder = (path: string, open: boolean): void => useFileState.setState((s) => ({ folders: { ...s.folders, [path]: open } }));

/** the folders around a file open, so that it can be seen */
export function reveal(path: string): void {
  useFileState.setState((s) => ({ folders: { ...s.folders, ...Object.fromEntries(ancestors(path).map((p) => [p, true])) } }));
}

/** the person looks at this file: its mark goes, and its tab stays */
export function seen(path: string): void {
  useFileState.setState((s) => ({
    watch: acknowledge(s.watch, path),
    preview: s.preview === `file:${path}` ? null : s.preview,
  }));
}

/** a person's own click on a file */
export function openFile(path: string): void {
  useUi.getState().open({ kind: 'file', path });
  seen(path);
}

function follow(path: string): void {
  const { tabs, open, close } = useUi.getState();
  const id = tabId({ kind: 'file', path });
  const before = useFileState.getState().preview;
  const added = !tabs.some((t) => tabId(t) === id);
  open({ kind: 'file', path }, { byPerson: false });
  if (before && before !== id) close(before);
  if (added || before !== id) useFileState.setState({ preview: added ? id : null });
}

export function useFiles() {
  return useQuery({ queryKey: ['files'], queryFn: getFiles });
}

export function useWatch(): void {
  const busy = useLive((s) => (s.envelope ? working(s.envelope.snapshot) : false));
  const { data } = useQuery({ queryKey: ['files'], queryFn: getFiles, refetchInterval: busy ? 2500 : 8000 });
  const following = useUi((s) => s.follow);
  const active = useUi((s) => s.active);

  useEffect(() => {
    if (!data) return;
    const { watch, fresh } = observe(useFileState.getState().watch, data.files);
    useFileState.setState({ watch });
    const ui = useUi.getState();
    if (!ui.follow) return;
    const changed = newestSource(fresh);
    if (changed) follow(changed.path);
    else if (ui.tabs.length === 0) {
      const entry = pickEntry(data.files);
      if (entry) follow(entry);
    }
  }, [data]);

  // Follow switched on: go to what changed while the person was looking elsewhere
  useEffect(() => {
    if (!following) return;
    const { watch } = useFileState.getState();
    const marks = marksOf(watch);
    const changed = newestSource([...marks.keys()].map((path) => ({ path, ...watch.last.get(path)! })));
    if (changed) follow(changed.path);
  }, [following]);

  useEffect(() => {
    if (active?.startsWith('file:')) reveal(active.slice(5));
  }, [active]);
}
