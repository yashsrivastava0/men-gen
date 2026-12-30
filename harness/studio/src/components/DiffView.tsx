/** What changed between a version and the one before: the files with their counts, then git's patch. */
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createViewer, INK, monaco } from '../editor/monaco.ts';
import { getDiff, type VersionDiff } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { sectionLines, totals } from '../lib/diff.ts';
import { Empty, Spinner } from './ui/Button.tsx';

type Compared = Extract<VersionDiff, { ok: true }>;

function Patch({ diff }: { diff: Compared }) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const starts = useMemo(() => sectionLines(diff.patch), [diff.patch]);
  const [at, setAt] = useState<string | null>(null);
  const sum = totals(diff.files);

  useEffect(() => {
    const made = createViewer(host.current!, {
      ariaLabel: `Changes of version ${diff.version}, view only`,
      minimap: { enabled: false },
      folding: false,
      renderLineHighlight: 'none',
      occurrencesHighlight: 'off',
      matchBrackets: 'never',
    });
    const model = monaco.editor.createModel(diff.patch, 'patch');
    made.setModel(model);
    editor.current = made;
    return () => {
      made.dispose();
      model.dispose();
      editor.current = null;
    };
  }, [diff.patch, diff.version]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-code text-code-ink">
      <div className="border-b border-code-line px-3 py-2">
        <p className="t-small text-code-soft">
          <strong className="font-semibold text-code-ink">{diff.version}</strong> compared with the version before:{' '}
          {diff.files.length} {diff.files.length === 1 ? 'file' : 'files'},{' '}
          <span className="tabular" style={{ color: INK.string }}>+{sum.added}</span> <span className="tabular" style={{ color: INK.tag }}>-{sum.removed}</span>
          {diff.cut && <span className="ml-2" style={{ color: INK.number }}>The patch was too long and is cut.</span>}
        </p>
        <ul className="scrollbar-soft mt-1 max-h-28 overflow-y-auto" aria-label="Changed files">
          {diff.files.map((f) => {
            const line = starts.get(f.path);
            return (
              <li key={f.path}>
                <button
                  type="button"
                  disabled={line === undefined}
                  aria-current={at === f.path || undefined}
                  className={cn('flex w-full items-center gap-2 rounded-md px-1.5 py-0.5 text-left font-mono text-[12px] hover:bg-code-raised disabled:cursor-default', at === f.path && 'bg-code-raised')}
                  onClick={() => {
                    setAt(f.path);
                    editor.current?.revealLineNearTop(line!);
                    editor.current?.setPosition({ lineNumber: line!, column: 1 });
                  }}
                >
                  <span className="min-w-0 flex-1 truncate">{f.path}</span>
                  <span className="tabular" style={{ color: INK.string }}>+{f.added}</span>
                  <span className="tabular" style={{ color: INK.tag }}>-{f.removed}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="relative min-h-0 flex-1"><div ref={host} className="absolute inset-0" /></div>
    </div>
  );
}

export default function DiffView({ version }: { version: string }) {
  const { data, error, isPending } = useQuery({ queryKey: ['diff', version], queryFn: () => getDiff(version) });
  if (isPending) return <Empty title="Comparing the versions"><Spinner /></Empty>;
  if (error) return <Empty title="The comparison did not run" tone="bad">{error.message}</Empty>;
  if (!data.ok) return <Empty title="Nothing to compare">{data.say}</Empty>;
  if (data.files.length === 0) return <Empty title="No file changed">Version {data.version} has the same code as the one before.</Empty>;
  return <Patch diff={data} />;
}
