/** What only the page knows: which tabs are open, which panel is shown. */
import { create } from 'zustand';

export type Tab = { kind: 'file'; path: string } | { kind: 'screen'; id: string } | { kind: 'diff'; version: string };
export const tabId = (t: Tab): string => (t.kind === 'file' ? `file:${t.path}` : t.kind === 'screen' ? `screen:${t.id}` : `diff:${t.version}`);

export type SideView = 'files' | 'screens' | 'versions';
export type BottomView = 'activity' | 'log' | 'problems';

interface Ui {
  tabs: Tab[];
  active: string | null;
  /** open the file that changed last, until the person opens one themselves */
  follow: boolean;
  side: SideView;
  bottom: BottomView;
  bottomHeight: number;
  /** a line the code view has still to go to */
  goto: { path: string; line: number } | null;
  /** open a file at a line: a tapped element leads to the line that draws it */
  jump(path: string, line: number): void;
  /** open a tab and show it. `byPerson: false` is the follower: it keeps following */
  open(tab: Tab, o?: { byPerson?: boolean }): void;
  close(id: string): void;
  select(id: string): void;
  set(change: Partial<Pick<Ui, 'follow' | 'side' | 'bottom' | 'bottomHeight'>>): void;
}

export const useUi = create<Ui>((set) => ({
  tabs: [],
  active: null,
  follow: true,
  side: 'files',
  bottom: 'activity',
  bottomHeight: 220,
  goto: null,
  jump: (path, line) => {
    useUi.getState().open({ kind: 'file', path });
    set({ goto: { path, line } });
  },
  open: (tab, o = {}) => set((s) => {
    const id = tabId(tab);
    const tabs = s.tabs.some((t) => tabId(t) === id) ? s.tabs : [...s.tabs, tab].slice(-12);
    return { tabs, active: id, ...(o.byPerson === false ? {} : { follow: false }) };
  }),
  close: (id) => set((s) => {
    const at = s.tabs.findIndex((t) => tabId(t) === id);
    const tabs = s.tabs.filter((t) => tabId(t) !== id);
    const next = tabs[Math.min(at, tabs.length - 1)];
    return { tabs, active: s.active === id ? (next ? tabId(next) : null) : s.active };
  }),
  select: (id) => set({ active: id, follow: false }),
  set: (change) => set(change),
}));
