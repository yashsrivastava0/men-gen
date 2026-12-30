/** Versions, what changed, and the way back. Going back is a new version. */
import { useState } from 'react';
import { cn } from '../lib/cn.ts';
import { act, useLive } from '../lib/live.ts';
import { tabId, useUi } from '../lib/ui.ts';
import { waiting } from '../lib/words.ts';
import { Button, Empty } from './ui/Button.tsx';

export function VersionList() {
  const envelope = useLive((s) => s.envelope);
  const versions = envelope?.snapshot.versions;
  if (!envelope || !versions?.length) return <Empty title="No version yet">The first version is made when you can try the app.</Empty>;
  const next = !waiting(envelope).any;
  return (
    <ol aria-label="Versions, newest first" className="h-full overflow-y-auto pb-3 scrollbar-soft">
      {[...versions].reverse().map((v) => <Version key={v.version} version={v} current={v.version === envelope.snapshot.build.app_version} next={next} />)}
    </ol>
  );
}

function Version({ version: v, current, next }: { version: { version: string; at: string; what: string }; current: boolean; next: boolean }) {
  const [asking, setAsking] = useState(false);
  const open = useUi((s) => s.open);
  const shown = useUi((s) => s.active === tabId({ kind: 'diff', version: v.version }));
  const back = (data: 'keep' | 'that-day') => async () => {
    if (await act({ do: 'restore', version: v.version, data })) setAsking(false);
  };
  return (
    <li aria-current={current || undefined} className={cn('grid gap-1 border-b border-line px-3 py-2.5', shown && 'bg-sunk')}>
      <h3 className="flex flex-wrap items-center gap-2 t-label">
        {v.version}
        {current && <span className="rounded-full bg-ok-tint px-2 t-mark text-ok-ink">this is what you see</span>}
      </h3>
      <p className="t-small break-words">{v.what}</p>
      <time dateTime={v.at} className="text-[11px] text-ink-faint tabular">{new Date(v.at).toLocaleString()}</time>
      <div className="flex flex-wrap gap-1.5">
        <Button className="h-7 px-2.5 text-[12px]" onPress={() => open({ kind: 'diff', version: v.version })}>Changed files</Button>
        {!current && !asking && <Button look="quiet" className="h-7 px-2.5 text-[12px]" onPress={() => setAsking(true)}>Go back to this</Button>}
      </div>
      {asking && !current && (
        <div role="group" aria-label={`Go back to ${v.version}`} className="grid gap-2 rounded-[12px] border border-line-strong bg-row p-2.5 t-small">
          <p>Go back to {v.version}? It becomes a new version, nothing is lost. What about data added since then?</p>
          <Button look={next ? 'go' : 'paper'} className="h-auto min-h-9 py-1.5 whitespace-normal" onPress={back('keep')}>Keep what I added (recommended)</Button>
          <Button className="h-auto min-h-9 py-1.5 whitespace-normal" onPress={back('that-day')}>Go back to that day's data</Button>
          <Button look="quiet" onPress={() => setAsking(false)}>Cancel</Button>
        </div>
      )}
    </li>
  );
}
