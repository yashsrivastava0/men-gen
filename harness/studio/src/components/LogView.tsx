/** The last lines of the logs, filtered, as they are written. */
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { logLine, RESULT_WORDS } from '../lib/activity.ts';
import { getLogs } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { useStickToBottom } from './stick.ts';
import { Empty, Spinner } from './ui/Button.tsx';

const KINDS = ['', 'model', 'tool', 'check', 'trial', 'publish', 'gate', 'decision', 'user', 'process', 'error'];
const RESULTS = ['', 'ok', 'pass', 'fail', 'did-not-run'];
const FIELD = 'h-7 rounded-full border border-line-strong bg-row px-2.5 t-mark text-ink';

export function LogView({ refetchInterval }: { refetchInterval: number | false }) {
  const [source, setSource] = useState('build');
  const [kind, setKind] = useState('');
  const [result, setResult] = useState('');
  const [contains, setContains] = useState('');
  const q = { source, lines: '300', ...(kind ? { kind } : {}), ...(result ? { result } : {}), ...(contains.trim() ? { contains: contains.trim() } : {}) };
  const log = useQuery({ queryKey: ['logs', 'view', q], queryFn: () => getLogs(q), refetchInterval, placeholderData: keepPreviousData });
  const rows = log.data?.rows;
  const stick = useStickToBottom<HTMLDivElement>(`${rows?.length} ${rows?.at(-1)?.ts}`);
  const select = (name: string, value: string, change: (v: string) => void, options: string[]) => (
    <select aria-label={name} value={value} onChange={(e) => change(e.target.value)} className={FIELD}>
      {options.map((o) => <option key={o} value={o}>{o || `any ${name}`}</option>)}
    </select>
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap gap-1.5 px-3 pb-1.5">
        {select('source', source, setSource, ['build', 'app'])}
        {select('kind', kind, setKind, KINDS)}
        {select('result', result, setResult, RESULTS)}
        <input type="search" value={contains} onChange={(e) => setContains(e.target.value)} placeholder="Contains" aria-label="Contains" className={cn(FIELD, 'w-44 placeholder:text-ink-faint')} />
      </div>
      <div {...stick} tabIndex={0} role="group" aria-label="Log lines" className="min-h-0 flex-1 overflow-auto border-t border-line bg-sunk px-3 py-1 font-mono text-[12px] leading-[1.6] scrollbar-soft">
        {log.isError && !rows ? <Empty title="The log could not be read" tone="bad">{log.error.message}</Empty>
          : !rows ? <Empty title="Reading the log"><Spinner /></Empty>
          : !rows.length ? <Empty title="No lines">{kind || result || contains ? 'Nothing matches these filters.' : `The ${source} log is empty.`}</Empty>
          : rows.map((row, i) => {
              const line = logLine(row);
              return (
                <p key={i} className="whitespace-pre">
                  <span className="text-ink-faint">{line.time}</span> <span className="text-ink-soft">{line.kind}</span>{' '}
                  <span className={cn(line.result === 'fail' && 'text-bad-ink', line.result === 'did-not-run' && 'text-warn-ink')}>{RESULT_WORDS[line.result] ?? line.result}</span>{' '}
                  {line.rest}
                </p>
              );
            })}
      </div>
    </div>
  );
}
