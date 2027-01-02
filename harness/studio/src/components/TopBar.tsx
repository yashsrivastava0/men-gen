/** Which app, which model, how far the build is, what it has cost, and the buttons that hold or move it. */
import { Popover } from '@base-ui/react/popover';
import { Check, ExternalLink, Pause, Play, Square, WifiOff, Server } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BuildSnapshot } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';
import { act, useLive } from '../lib/live.ts';
import { money, PHASES, sentence, waiting, working } from '../lib/words.ts';
import { Button, buttonClass } from './ui/Button.tsx';
import { LogoMark } from './ui/Logo.tsx';

const STATE_WORDS = { done: 'done', running: 'now', waiting: 'not started' } as const;

/** Done is a filled tick, waiting an empty ring, the current one is named: shape and word, not colour alone. */
function Phases({ s }: { s: BuildSnapshot }) {
  const moving = working(s);
  return (
    <ol aria-label="Build phases" className="flex min-w-0 items-center">
      {s.phases.map((p, i) => {
        const name = PHASES[p.phase]?.[0] ?? p.name;
        return (
          <li key={p.phase} className="flex shrink-0 items-center" title={`${name}: ${STATE_WORDS[p.state]}`} aria-current={p.state === 'running' ? 'step' : undefined}>
            {i > 0 && <span aria-hidden className={cn('h-px w-1.5 xl:w-2', p.state === 'waiting' ? 'bg-line-strong' : 'bg-ok')} />}
            {p.state === 'running' ? (
              <span className="flex h-6 items-center gap-1.5 rounded-full border border-line-strong bg-row px-2.5 t-mark text-ink shadow-[var(--paper-lift)]">
                <span aria-hidden className={cn('h-2 w-2 rounded-full bg-sky', moving && 'animate-pulse')} />
                {name}
                <span className="sr-only">: now</span>
              </span>
            ) : (
              <span className={cn('grid h-3.5 w-3.5 place-items-center rounded-full', p.state === 'done' ? 'bg-ok text-paper' : 'border border-line-strong')}>
                {p.state === 'done' && <Check aria-hidden className="h-2.5 w-2.5" strokeWidth={4} />}
                <span className="sr-only">{name}: {STATE_WORDS[p.state]}</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function Money({ s }: { s: BuildSnapshot }) {
  const [open, setOpen] = useState(false);
  const [usd, setUsd] = useState('');
  const limit = s.run_stops_at_micro_usd ?? s.budget_micro_usd;
  const share = limit > 0 ? Math.min(1, s.spent_micro_usd / limit) : 0;
  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="grid gap-1">
        <span className="tabular t-mark whitespace-nowrap text-ink">
          {money(s.spent_micro_usd)} <span className="text-ink-faint">of {money(limit)}</span>
        </span>
        <span role="progressbar" aria-label="Money spent of the limit" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-valuetext={`${money(s.spent_micro_usd)} of ${money(limit)}`} className="h-1 w-full overflow-hidden rounded-full bg-line">
          <span className={cn('block h-full rounded-full', share > 0.85 ? 'bg-warn' : 'bg-sky')} style={{ width: `${share * 100}%` }} />
        </span>
      </div>
      {/* the limit of the command in the terminal is raised there, with a new --max-usd */}
      {s.run_stops_at_micro_usd === undefined && <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next) setUsd(String(Math.ceil(limit / 1e6) + 10)); }}>
        <Popover.Trigger className={buttonClass('quiet', 'sm', 'h-7 px-2.5 text-[12px]')}>Raise limit</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={8} align="end" className="z-50">
            <Popover.Popup className="w-60 rounded-[14px] border border-line bg-row p-3 shadow-[var(--paper-shadow)]">
              <Popover.Title className="t-label">A higher limit</Popover.Title>
              <Popover.Description className="t-small text-ink-faint">The build stops spending when it reaches the limit.</Popover.Description>
              <form
                className="mt-2 flex items-end gap-2"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const value = Number(usd);
                  if (value > 0 && await act({ do: 'raise-budget', build: Math.round(value * 1e6) })) setOpen(false);
                }}
              >
                <label className="grid flex-1 gap-0.5 t-mark text-ink-soft">
                  New limit in USD
                  <input type="number" min="1" max="10000" step="1" required value={usd} onChange={(e) => setUsd(e.target.value)} className="tabular h-9 w-full rounded-[10px] border border-line-strong bg-paper px-2.5 t-small text-ink" />
                </label>
                <button type="submit" className={buttonClass('paper', 'sm')}>Raise</button>
              </form>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>}
    </div>
  );
}

/** As the older page: a finished build has no buttons, a held one goes on, a running one can be held. */
function Controls({ s, offline }: { s: BuildSnapshot; offline: boolean }) {
  const [sure, setSure] = useState(false);
  const status = s.build.status;
  useEffect(() => {
    if (!sure) return;
    const timer = window.setTimeout(() => setSure(false), 4000);
    return () => window.clearTimeout(timer);
  }, [sure]);
  if (status === 'finished') return null;
  if (status === 'paused' || status === 'stopped' || status === 'failed') {
    return (
      <Button look="go" disabled={offline} onPress={() => act({ do: 'resume' })}>
        <Play aria-hidden className="h-3.5 w-3.5" /> Resume
      </Button>
    );
  }
  const backend = s.build.phase === '6' && s.build.store === 'memory' && !s.build.approvals.preview1;
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {backend && (
        <Button look="go" disabled={offline} onPress={() => act({ do: 'build-backend' })}>
          <Server aria-hidden className="h-3.5 w-3.5" /> Build the backend
        </Button>
      )}
      <Button look="paper" disabled={offline} onPress={() => act({ do: 'pause' })}>
        <Pause aria-hidden className="h-3.5 w-3.5" /> Pause
      </Button>
      <Button
        look="danger"
        disabled={offline || status === 'stopping'}
        aria-live="polite"
        onBlur={() => setSure(false)}
        onPress={() => {
          if (!sure) return setSure(true);
          setSure(false);
          return act({ do: 'stop' });
        }}
      >
        <Square aria-hidden className="h-3 w-3" /> {sure ? 'Click again to stop' : 'Stop'}
      </Button>
    </div>
  );
}

export function TopBar() {
  const envelope = useLive((st) => st.envelope);
  const online = useLive((st) => st.online);
  if (!envelope) return null;
  const s = envelope.snapshot;
  // the questions are right below: the line does not say them a second time
  const line = s.build.status === 'needs_user' && waiting(envelope).any ? 'Waiting for your answer below.' : sentence(s);
  return (
    <header className="border-b border-line bg-paper">
      <div className="flex h-12 items-center gap-3 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <LogoMark />
          <h1 className="max-w-48 truncate t-lead" title={s.build.name}>{s.build.name}</h1>
          <span
            className={cn('shrink-0 rounded-full border px-2 py-0.5 t-mark', envelope.practice ? 'border-line text-ink-soft' : 'border-warn bg-warn-tint text-warn-ink')}
            title={envelope.practice ? 'A practice model answers. No money is spent on a real model.' : 'Real model calls. They cost real money.'}
          >
            {envelope.practice ? 'Practice model' : 'Live: real cost'}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 justify-center overflow-hidden"><Phases s={s} /></div>
        <Money s={s} />
        <Controls s={s} offline={!online} />
        <a href="/" target="_blank" rel="noopener" className={buttonClass('quiet', 'sm', 'px-2.5')} title="The honest report and the older page, in a new tab">
          Full report <ExternalLink aria-hidden className="h-3.5 w-3.5" />
        </a>
      </div>
      {online ? (
        <p aria-live="polite" className="truncate border-t border-line px-3 py-1 t-small text-ink-soft" title={line}>{line}</p>
      ) : (
        <p role="alert" className="flex items-center gap-2 border-t border-line bg-bad-tint px-3 py-1 t-small font-semibold text-bad-ink">
          <WifiOff aria-hidden className="h-3.5 w-3.5 shrink-0" />
          The harness does not answer. What you see is from before. Trying again by itself.
        </p>
      )}
    </header>
  );
}
