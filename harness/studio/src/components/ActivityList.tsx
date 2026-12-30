/** The build's steps in plain words, newest at the bottom. */
import type { Activity } from '../lib/activity.ts';
import { clock } from '../lib/words.ts';
import { StepMark } from './Marks.tsx';
import { useStickToBottom } from './stick.ts';
import { Empty, Spinner } from './ui/Button.tsx';

export function ActivityList({ rows, error }: { rows: Activity[] | null; error: Error | null }) {
  const last = rows?.at(-1);
  const stick = useStickToBottom<HTMLOListElement>(`${rows?.length} ${last?.time} ${last?.count}`);
  if (!rows) {
    return error
      ? <Empty title="The activity could not be read" tone="bad">{error.message}</Empty>
      : <Empty title="Reading the activity"><Spinner /></Empty>;
  }
  if (!rows.length) return <Empty title="Nothing has happened yet">The steps of the build appear here: checks, trials and published versions.</Empty>;
  return (
    <ol {...stick} tabIndex={0} aria-label="Activity" className="h-full overflow-y-auto px-3 py-1 scrollbar-soft">
      {rows.map((r, i) => (
        <li key={i} className="flex items-start gap-2 py-[3px] t-small">
          <time dateTime={r.time} className="w-[62px] shrink-0 text-ink-faint tabular">{clock(r.time)}</time>
          <StepMark mark={r.mark} className="mt-[2px]" />
          <p className="min-w-0 flex-1 break-words">
            <span className="font-[600]">{r.title}</span>
            {r.count > 1 && <span className="ml-1 text-ink-faint tabular">×{r.count}</span>}
            {r.detail && <span className="ml-2 text-ink-soft">{r.detail}</span>}
          </p>
        </li>
      ))}
    </ol>
  );
}
