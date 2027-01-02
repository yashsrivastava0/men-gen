/** The honest report (GET /api/report), in short: what was checked, what was not, what is not fixed. */
import { useQuery } from '@tanstack/react-query';
import { getJson } from '../lib/api.ts';
import { Spinner } from './ui/Button.tsx';

/** The fields of HonestReport (src/web/report.ts) that are shown here. */
interface Report {
  version: string;
  unproven?: string[];
  failing?: string[];
  stand_in: boolean;
  practice: boolean;
  screens: { total: number; done: number; placeholders: { screen: string; title: string; why: string }[] };
  tests: Record<'passed' | 'failed' | 'unsteady' | 'blocked' | 'stale' | 'not_run', number>;
  not_checked: string[];
  never_on_a_phone: boolean;
  faults: { screen: string | null; message: string }[];
}

export function HonestReportView() {
  const report = useQuery({ queryKey: ['report'], queryFn: () => getJson<Report>('/api/report'), staleTime: 0 });
  if (report.isPending) return <Spinner label="Reading the report" />;
  if (report.isError) return <p className="t-small text-bad-ink">{report.error.message}</p>;
  const r = report.data;
  const t = r.tests;
  return (
    <div className="grid gap-1 t-small text-ink-soft">
      {!!r.unproven?.length && <p className="text-warn-ink">Not proven by tests: {r.unproven.join(', ')}.</p>}
      {r.failing?.map((text) => <p key={text} className="text-warn-ink">Not right yet: {text}.</p>)}
      {r.practice && <p className="text-warn-ink">Practice: made by a scripted model, no real AI, no cost.</p>}
      {r.stand_in && <p className="text-warn-ink">Made from a stand-in book, not an approved one.</p>}
      <p>Screens: {r.screens.done} of {r.screens.total} done, {r.screens.placeholders.length} placeholder.</p>
      <p className="tabular">Checks: passed {t.passed}, failed {t.failed}, unsteady {t.unsteady}, blocked {t.blocked}, old {t.stale}, not run {t.not_run}.</p>
      <p>Not checked: {r.not_checked.join(', ')}.{r.never_on_a_phone ? ' Never run on a phone.' : ''}</p>
      {r.screens.placeholders.map((p) => <p key={p.screen}>Placeholder: {p.title}. {p.why}</p>)}
      {r.faults.slice(0, 20).map((f, i) => <p key={i}>Not fixed: {f.screen ? `${f.screen}: ` : ''}{f.message}</p>)}
    </div>
  );
}
