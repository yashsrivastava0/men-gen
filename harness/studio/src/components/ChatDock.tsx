/** The conversation: wishes in, answers out. An element pointed at in the app goes with the wish. */
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../lib/cn.ts';
import { act, useLive } from '../lib/live.ts';
import { openWork, type ShownChange } from '../lib/preview.ts';
import { clock, waiting } from '../lib/words.ts';
import { usePointing } from './pointing.ts';
import { Button, IconButton } from './ui/Button.tsx';

export function ChatDock() {
  const envelope = useLive((s) => s.envelope);
  const picked = usePointing((s) => s.picked);
  const where = usePointing((s) => s.where);
  const [open, setOpen] = useState(true);
  const [text, setText] = useState(() => sessionStorage.getItem('wish') ?? '');
  const [sending, setSending] = useState(false);
  const log = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const atEnd = useRef(true);

  // the newest words stay in view, unless the person has scrolled up
  useLayoutEffect(() => {
    if (atEnd.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [envelope, open]);
  // after a tap in the app the next thing is to say what about it
  useEffect(() => {
    if (picked) input.current?.focus();
  }, [picked]);

  if (!envelope) return null;
  const changes = envelope.snapshot.changes as ShownChange[];
  const { open: underWay, looks } = openWork(changes);
  const nothingElseWaits = !waiting(envelope).any;
  const empty = !envelope.chat.length && !underWay.length && !looks.length;

  const write = (value: string) => {
    setText(value);
    sessionStorage.setItem('wish', value);
  };
  const send = async (e?: FormEvent) => {
    e?.preventDefault();
    const wish = text.trim();
    if (!wish || sending) return;
    setSending(true);
    atEnd.current = true;
    try {
      if (await act({ do: 'wish', text: wish, ...(picked ?? {}) })) {
        setText('');
        sessionStorage.removeItem('wish');
        usePointing.setState({ picked: null });
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <section aria-label="Conversation" className={cn('flex min-h-0 flex-col border-t border-line bg-row', open && !empty && 'h-[clamp(200px,30vh,260px)]')}>
      <header className="flex h-8 shrink-0 items-center gap-2 px-3">
        <h2 className="min-w-0 flex-1 truncate t-mark text-ink-soft">
          Conversation{looks.length > 0 ? ` · ${looks.length} to decide` : underWay.length > 0 ? ` · ${underWay.length} under way` : ''}
        </h2>
        {!empty && (
          <IconButton label={open ? 'Hide the conversation' : 'Show the conversation'} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />}
          </IconButton>
        )}
      </header>
      {open && !empty && (
        <ol
          ref={log}
          aria-live="polite"
          tabIndex={0}
          aria-label="Messages"
          onScroll={(e) => {
            const box = e.currentTarget;
            atEnd.current = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
          }}
          className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 pb-2 scrollbar-soft"
        >
          {envelope.chat.map((m) => (
            <li key={m.id} className={cn('max-w-[88%] rounded-[12px] px-3 py-1.5', m.from === 'user' ? 'self-end bg-sunk' : 'self-start border border-line')}>
              <p className="t-small break-words whitespace-pre-wrap">
                <span className="sr-only">{m.from === 'user' ? 'You: ' : 'Harness: '}</span>
                {m.text}
              </p>
              <time dateTime={m.at} className="block text-[11px] text-ink-faint tabular">{clock(m.at)}</time>
            </li>
          ))}
          {underWay.map((c) => (
            <li key={c.id} className="rounded-[10px] border border-dashed border-line-strong px-3 py-1.5 t-small break-words">
              <b className="font-[650]">{c.status}</b> <span className="text-ink-soft">{c.say || c.wish}</span>
            </li>
          ))}
          {looks.map((c, i) => <LookChange key={c.id} change={c} next={i === 0 && nothingElseWaits} />)}
        </ol>
      )}
      <form onSubmit={send} className="shrink-0 px-3 pt-1 pb-2.5">
        {picked && (
          <p className="mb-1.5 flex w-fit max-w-full items-center gap-1 rounded-full bg-sunk py-0.5 pr-1 pl-2.5 t-mark text-ink-soft">
            <span className="truncate">About {picked.element || picked.screen} on {picked.screen}</span>
            {where && <span className="truncate text-ink-faint">{where}</span>}
            <IconButton label="Do not point at this" className="h-5 w-5" onClick={() => usePointing.setState({ picked: null })}>
              <X size={12} aria-hidden="true" />
            </IconButton>
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            value={text}
            rows={open && !empty ? 2 : 1}
            maxLength={4000}
            placeholder={empty ? 'What should change? Try the app first.' : 'What should change?'}
            aria-label="Your wish. Enter sends, Shift and Enter makes a new line"
            onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              void send();
            }}
            className="min-w-0 flex-1 resize-none rounded-[14px] border border-line-strong bg-paper px-3 py-1.5 t-small text-ink placeholder:text-ink-faint"
          />
          <Button type="submit" look={text.trim() && nothingElseWaits && !looks.length ? 'go' : 'paper'} disabled={sending || !text.trim()}>Send</Button>
        </div>
      </form>
    </section>
  );
}

/** A change of looks: before and after, and the person decides, because no test proves a look. */
function LookChange({ change: c, next }: { change: ShownChange & { look: NonNullable<ShownChange['look']> }; next: boolean }) {
  const { before, after, changed, size, can_undo: canUndo } = c.look;
  const picture = (src: string, name: string) => (
    <figure className="min-w-0">
      <img src={src} alt={`${name} the change`} className="w-full rounded-[8px] border border-line" />
      <figcaption className="text-center text-[11px] text-ink-faint">{name}</figcaption>
    </figure>
  );
  return (
    <li className="grid shrink-0 gap-1.5 rounded-[12px] border border-line-strong bg-paper p-2.5 t-small">
      <p className="font-[650] break-words">{c.wish}</p>
      <p className="text-ink-soft">No test proves a look. Compare, then keep it or undo it.</p>
      {before && after
        ? <div className="grid grid-cols-2 gap-2">{picture(before, 'Before')}{picture(after, 'After')}</div>
        : <p className="text-ink-faint">No pictures could be taken. Please look at the app.</p>}
      {changed === false && <p className="text-ink-faint">I saw no difference on the screens I compared.</p>}
      {size && <p className="text-ink-faint">What you pointed at: {size.before} before, {size.after} after.</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button look={next ? 'go' : 'paper'} onPress={() => act({ do: 'keep', change: c.id })}>Keep</Button>
        {canUndo
          ? <Button onPress={() => act({ do: 'undo', change: c.id })}>Undo</Button>
          : <span className="text-ink-faint">There is a newer version since: say what to change.</span>}
      </div>
    </li>
  );
}
