/** "Your turn": everything the build waits for, one line of reason and the buttons that answer it. */
import { Hand } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import type { BuildSnapshot } from '../lib/api.ts';
import { act, useLive } from '../lib/live.ts';
import { APPROVALS, waiting } from '../lib/words.ts';
import { HonestReportView } from './HonestReport.tsx';
import { Button } from './ui/Button.tsx';

export function TurnBanner() {
  const envelope = useLive((s) => s.envelope);
  if (!envelope) return null;
  const { questions, stuck, blockers, any } = waiting(envelope);
  if (!any) return null;
  return (
    <section aria-label="Your turn" aria-live="polite" className="max-h-[30vh] min-h-0 overflow-y-auto border-b border-line bg-warn-tint px-3 py-2 scrollbar-soft">
      <h2 className="mb-1 flex items-center gap-1.5 t-mark text-warn-ink">
        <Hand size={13} aria-hidden="true" /> Your turn
      </h2>
      <ul className="grid gap-1.5">
        {blockers.map((b) => (
          <Ask key={b.id}>
            <p className="t-small font-[580] break-words">{b.say}</p>
            {b.do && <p className="t-small text-ink-faint">{b.do}</p>}
          </Ask>
        ))}
        {/* only the first thing waiting gets the coral button: one next action on the screen */}
        {questions.map((q, i) => <Question key={q.id} question={q} snapshot={envelope.snapshot} next={i === 0} />)}
        {stuck.map((t, i) => (
          <Ask key={t.id}>
            <p className="t-small font-[580]">{t.title} is stuck.</p>
            <div className="flex flex-wrap gap-2">
              <Button look={i === 0 && !questions.length ? 'go' : 'paper'} onPress={() => act({ do: 'retry', task: t.id })}>Try again</Button>
              <Button onPress={() => act({ do: 'placeholder', task: t.id })}>Leave as placeholder</Button>
            </div>
          </Ask>
        ))}
      </ul>
    </section>
  );
}

const Ask = ({ children }: { children: React.ReactNode }) => (
  <li className="grid gap-1.5 rounded-[12px] border border-line bg-row px-3 py-2 shadow-[var(--paper-lift)]">{children}</li>
);

function Question({ question: q, snapshot, next }: { question: BuildSnapshot['questions'][number]; snapshot: BuildSnapshot; next: boolean }) {
  const [own, setOwn] = useState('');
  const [report, setReport] = useState(false);
  const kind = q.id.split(':')[0]!; // a second look asks as examples:2
  const more = APPROVALS[kind];
  const look = kind === 'examples'; // the words typed here go to the art director
  const hint = look ? 'What should look different? Colours, corners, spacing' : 'Or in your own words';
  const held = kind === 'held'; // a change on hold: one of its two buttons, nothing in own words
  const options = look ? q.options.slice(0, 1) : q.options;
  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (own.trim() && (await act({ do: 'answer', question: q.id, text: own.trim() }))) setOwn('');
  };
  return (
    <Ask>
      <p className="t-small font-[580] break-words whitespace-pre-line">{q.text}</p>
      {more && <p className="t-small text-ink-soft">{more(snapshot)}{snapshot.preview.url ? ' Try it in the phone on the right.' : ''}</p>}
      <div className="flex flex-wrap items-center gap-2">
        {options.map((option, i) => (
          <Button key={option} look={i === 0 && next ? 'go' : 'paper'} className="h-auto min-h-9 py-1.5 text-left whitespace-normal" onPress={() => act({ do: 'answer', question: q.id, text: option })}>
            {i === 0 && !more && !held ? `${option} (recommended)` : option}
          </Button>
        ))}
        {more && <Button look="quiet" aria-expanded={report} onPress={() => setReport((open) => !open)}>{report ? 'Close the report' : 'Read the honest report'}</Button>}
        {(look || (!more && !held)) && (
          <form onSubmit={send} className="flex min-w-[min(100%,18rem)] flex-1 gap-2">
            <input
              value={own}
              onChange={(e) => setOwn(e.target.value)}
              aria-label={hint}
              placeholder={hint}
              maxLength={4000}
              className="h-9 min-w-0 flex-1 rounded-full border border-line-strong bg-paper px-3.5 t-small text-ink placeholder:text-ink-faint"
            />
            <Button type="submit" disabled={!own.trim()}>{look ? 'Change the look' : 'Send'}</Button>
          </form>
        )}
      </div>
      {report && <HonestReportView />}
    </Ask>
  );
}
