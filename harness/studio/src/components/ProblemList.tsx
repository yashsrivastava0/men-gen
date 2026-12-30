/** Faults the checks found, with their fault files, and the steps that failed or did not run. */
import { FileText } from 'lucide-react';
import type { Activity } from '../lib/activity.ts';
import type { StudioFault } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { useUi } from '../lib/ui.ts';
import { clock } from '../lib/words.ts';
import { StepMark } from './Marks.tsx';
import { Empty, Spinner } from './ui/Button.tsx';

const STATUS: Record<StudioFault['status'], string> = {
  open: 'bg-bad-tint text-bad-ink',
  unfixed: 'bg-bad-tint text-bad-ink',
  fixed: 'bg-ok-tint text-ok-ink',
  dropped: 'bg-sunk text-ink-faint',
};

export interface BrokenTask { id: string; title: string; status: string; say: string | null }

export function ProblemList({ faults, rows, broken, error }: { faults: StudioFault[] | null; rows: Activity[] | null; broken: BrokenTask[]; error: Error | null }) {
  if (!faults || !rows) {
    return error
      ? <Empty title="The problems could not be read" tone="bad">{error.message}</Empty>
      : <Empty title="Reading the problems"><Spinner /></Empty>;
  }
  if (!faults.length && !rows.length && !broken.length) return <Empty title="No problems recorded">No fault and no failed or skipped step is in the records. That is not proof that everything was checked.</Empty>;
  return (
    <div tabIndex={0} role="group" aria-label="Problems" className="h-full overflow-y-auto px-3 py-1 scrollbar-soft">
      {broken.length > 0 && (
        <ul aria-label="Work that could not be finished">
          {broken.map((t) => (
            <li key={t.id} className="flex flex-wrap items-baseline gap-x-2 border-b border-line py-1.5 t-small last:border-b-0">
              <span className="rounded-full bg-bad-tint px-2 t-mark text-bad-ink">{t.status}</span>
              <span className="font-[600]">{t.title}</span>
              {t.say && <span className="min-w-0 break-words text-ink-soft">{t.say}</span>}
            </li>
          ))}
        </ul>
      )}
      {faults.length > 0 && (
        <ul aria-label="Faults">
          {faults.map((f) => <Fault key={f.id} fault={f} />)}
        </ul>
      )}
      {rows.length > 0 && (
        <>
          <h3 className="pt-2 pb-1 t-mark text-ink-faint">Steps that failed or did not run</h3>
          <ul>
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
          </ul>
        </>
      )}
    </div>
  );
}

function Fault({ fault: f }: { fault: StudioFault }) {
  const open = useUi((s) => s.open);
  return (
    <li className="border-b border-line py-1.5 t-small last:border-b-0">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <span className={cn('rounded-full px-2 t-mark', STATUS[f.status])}>{f.status}</span>
        <span className="font-mono text-[12px] text-ink-soft">{f.check}</span>
        {f.screen && (
          <button type="button" onClick={() => open({ kind: 'screen', id: f.screen! })} className="rounded text-ink-soft underline underline-offset-2 hover:text-ink">{f.screen}</button>
        )}
        {f.file && (
          <button type="button" onClick={() => open({ kind: 'file', path: f.file! })} className="min-w-0 truncate rounded font-mono text-[12px] text-ink-soft underline underline-offset-2 hover:text-ink">{f.file}</button>
        )}
        <span className="text-ink-faint tabular">{f.attempts} {f.attempts === 1 ? 'try' : 'tries'} · {clock(f.at)}</span>
      </p>
      <p className="break-words">{f.message}</p>
      {(f.expected !== null || f.got !== null) && (
        <p className="break-words text-ink-soft">
          {f.expected !== null && <>Expected: <code className="font-mono text-[12px]">{f.expected}</code> </>}
          {f.got !== null && <>Got: <code className="font-mono text-[12px]">{f.got}</code></>}
        </p>
      )}
      {f.report !== null && (
        <details className="mt-0.5">
          <summary className="flex w-fit cursor-pointer items-center gap-1 rounded text-ink-faint hover:text-ink">
            <FileText size={12} aria-hidden="true" /> Fault file
          </summary>
          <pre tabIndex={0} className="mt-1 max-h-60 overflow-auto rounded-[8px] bg-sunk p-2 font-mono text-[12px] whitespace-pre-wrap">{f.report}</pre>
        </details>
      )}
    </li>
  );
}
