/** Activity, log and problems, under the editor. Its height is dragged by the top edge or set with the arrow keys. */
import { Tabs } from '@base-ui/react/tabs';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { activity, clampHeight, MIN_PANEL, troubles } from '../lib/activity.ts';
import { getFaults, getLogs } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { useLive } from '../lib/live.ts';
import { type BottomView, useUi } from '../lib/ui.ts';
import { working } from '../lib/words.ts';
import { ActivityList } from './ActivityList.tsx';
import { LogView } from './LogView.tsx';
import { ProblemList } from './ProblemList.tsx';
import { IconButton } from './ui/Button.tsx';

const VIEWS: [BottomView, string][] = [['activity', 'Activity'], ['log', 'Log'], ['problems', 'Problems']];

export function BottomPanel() {
  const view = useUi((s) => s.bottom);
  const height = useUi((s) => s.bottomHeight);
  const set = useUi((s) => s.set);
  const snapshot = useLive((s) => s.envelope?.snapshot);
  const [open, setOpen] = useState(true);
  const [seen, setSeen] = useState(view);
  const windowHeight = useWindowHeight();
  if (seen !== view) {
    setSeen(view); // somebody asked for a view: show it
    setOpen(true);
  }

  const refetchInterval = snapshot && working(snapshot) ? 3000 : (false as const);
  const faults = useQuery({ queryKey: ['faults'], queryFn: getFaults, refetchInterval });
  const failed = useQuery({ queryKey: ['logs', 'problems', 'fail'], queryFn: () => getLogs({ source: 'build', result: 'fail', lines: '200' }), refetchInterval });
  const skipped = useQuery({ queryKey: ['logs', 'problems', 'did-not-run'], queryFn: () => getLogs({ source: 'build', result: 'did-not-run', lines: '200' }), refetchInterval });
  const steps = useQuery({ queryKey: ['logs', 'activity'], queryFn: () => getLogs({ source: 'build', lines: '300' }), refetchInterval, enabled: open && view === 'activity' });

  const tasks = new Map((snapshot?.tasks ?? []).map((t) => [t.id, t.title]));
  const rows = troubles([...(failed.data?.rows ?? []), ...(skipped.data?.rows ?? [])], tasks);
  // a task can fail with no fault file and no failed log row: the task itself says so
  const broken = (snapshot?.tasks ?? []).filter((t) => t.status === 'failed' || t.status === 'blocked')
    .map((t) => ({ ...t, say: snapshot!.questions.find((q) => q.task === t.id && q.answer === null)?.text ?? null }));
  const count = (faults.data?.faults.filter((f) => f.status === 'open' || f.status === 'unfixed').length ?? 0) + rows.length + broken.length;
  const shown = clampHeight(height, windowHeight);

  return (
    <Tabs.Root
      value={view}
      onValueChange={(next) => {
        set({ bottom: next as BottomView });
        setOpen(true);
      }}
      className="relative flex min-h-0 flex-col border-t border-line bg-paper"
      style={open ? { height: shown } : undefined}
    >
      {open && <Resize height={shown} windowHeight={windowHeight} />}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 px-2">
        <Tabs.List aria-label="Build output" className="flex h-full items-center gap-1">
          {VIEWS.map(([value, name]) => (
            <Tabs.Tab key={value} value={value} className="flex h-7 items-center gap-1.5 rounded-full px-3 t-mark text-ink-faint hover:bg-hover hover:text-ink data-active:bg-sunk data-active:text-ink">
              {name}
              {value === 'problems' && count > 0 && <span className="rounded-full bg-bad-tint px-1.5 text-bad-ink tabular">{count}</span>}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <IconButton label={open ? 'Hide the panel' : 'Show the panel'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
        </IconButton>
      </div>
      <Tabs.Panel value="activity" className={cn('min-h-0 flex-1', !open && 'hidden')}>
        <ActivityList rows={steps.data ? activity(steps.data.rows, tasks) : null} error={steps.error} />
      </Tabs.Panel>
      <Tabs.Panel value="log" className={cn('min-h-0 flex-1', !open && 'hidden')}>
        <LogView refetchInterval={refetchInterval} />
      </Tabs.Panel>
      <Tabs.Panel value="problems" className={cn('min-h-0 flex-1', !open && 'hidden')}>
        <ProblemList
          faults={faults.data?.faults ?? null}
          rows={failed.data && skipped.data ? rows : null}
          broken={broken}
          error={faults.error ?? failed.error ?? skipped.error}
        />
      </Tabs.Panel>
    </Tabs.Root>
  );
}

/** The top edge: drag it, or focus it and use the arrow keys, Home and End. */
function Resize({ height, windowHeight }: { height: number; windowHeight: number }) {
  const set = useUi((s) => s.set);
  const put = (next: number) => set({ bottomHeight: clampHeight(next, windowHeight) });
  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      aria-label="Height of the panel"
      aria-valuenow={height}
      aria-valuemin={MIN_PANEL}
      aria-valuemax={clampHeight(Infinity, windowHeight)}
      tabIndex={0}
      className="absolute inset-x-0 -top-1 z-10 h-2 cursor-row-resize touch-none hover:bg-line-strong focus-visible:bg-line-strong"
      onKeyDown={(e) => {
        const next = { ArrowUp: height + 16, ArrowDown: height - 16, Home: MIN_PANEL, End: Infinity }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        put(next);
      }}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const from = { y: e.clientY, height };
        const edge = e.currentTarget;
        // captured, so that a drag over the app's frame still reaches this edge
        edge.setPointerCapture(e.pointerId);
        const move = (at: PointerEvent) => put(from.height + from.y - at.clientY);
        const end = () => {
          edge.removeEventListener('pointermove', move);
          edge.removeEventListener('lostpointercapture', end);
        };
        edge.addEventListener('pointermove', move);
        edge.addEventListener('lostpointercapture', end);
      }}
    />
  );
}

function useWindowHeight(): number {
  const [height, setHeight] = useState(window.innerHeight);
  useEffect(() => {
    const read = () => setHeight(window.innerHeight);
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, []);
  return height;
}
