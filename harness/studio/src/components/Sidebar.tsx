/** The left of the workbench: the files, the screens with their state, and the versions. */
import { Tabs } from '@base-ui/react/tabs';
import { useMemo } from 'react';
import { useFileState, useWatch } from '../editor/watch.ts';
import { marksOf } from '../lib/changes.ts';
import { useLive } from '../lib/live.ts';
import { type SideView, useUi } from '../lib/ui.ts';
import { FileTree } from './FileTree.tsx';
import { ScreenList } from './ScreenList.tsx';
import { VersionList } from './VersionList.tsx';

const TAB = 'flex h-6 flex-1 items-center justify-center gap-1.5 rounded-full t-mark text-ink-faint transition-colors hover:text-ink data-[active]:bg-row data-[active]:text-ink data-[active]:shadow-[var(--paper-lift)]';
const PANEL = 'min-h-0 flex-1';

export function Sidebar() {
  useWatch();
  const side = useUi((s) => s.side);
  const tiles = useLive((s) => s.envelope?.snapshot.tiles);
  const watch = useFileState((s) => s.watch);
  const changed = useMemo(() => marksOf(watch).size, [watch]);
  const done = tiles?.filter((t) => t.state === 'done').length ?? 0;
  return (
    <Tabs.Root value={side} onValueChange={(value) => useUi.getState().set({ side: value as SideView })} className="flex h-full min-h-0 flex-col bg-sunk">
      <Tabs.List activateOnFocus aria-label="Project views" className="m-1.5 flex shrink-0 gap-0.5">
        <Tabs.Tab value="files" className={TAB}>
          Files
          {changed > 0 && <span className="tabular rounded-full bg-warn-tint px-1.5 text-[10px] text-warn-ink" title={`${changed} new or changed`}>{changed}</span>}
        </Tabs.Tab>
        <Tabs.Tab value="screens" className={TAB}>
          Screens
          {tiles && tiles.length > 0 && <span className="tabular text-[10px] text-ink-faint" title={`${done} of ${tiles.length} done`}>{done}/{tiles.length}</span>}
        </Tabs.Tab>
        <Tabs.Tab value="versions" className={TAB}>Versions</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="files" className={PANEL}><FileTree /></Tabs.Panel>
      <Tabs.Panel value="screens" className={`${PANEL} scrollbar-soft overflow-auto`}><ScreenList /></Tabs.Panel>
      <Tabs.Panel value="versions" className={`${PANEL} scrollbar-soft overflow-auto`}><VersionList /></Tabs.Panel>
    </Tabs.Root>
  );
}
