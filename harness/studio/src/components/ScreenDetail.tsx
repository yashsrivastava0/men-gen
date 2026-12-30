/** Everything about one screen: pictures, state, checklist, faults, and its sheet in plain words. */
import { useQuery } from '@tanstack/react-query';
import { CHECK_WORDS } from '../lib/activity.ts';
import { getScreen } from '../lib/api.ts';
import { act, useLive } from '../lib/live.ts';
import { working } from '../lib/words.ts';
import { StepMark, TileState } from './Marks.tsx';
import { Button, Empty, Spinner } from './ui/Button.tsx';

const STUCK = ['blocked', 'failed', 'placeholder', 'needs_user'];

export function ScreenDetail({ id }: { id: string }) {
  const snapshot = useLive((s) => s.envelope?.snapshot);
  const screen = useQuery({ queryKey: ['screen', id], queryFn: () => getScreen(id), refetchInterval: snapshot && working(snapshot) ? 3000 : false });
  const d = screen.data;
  if (!d) {
    return screen.isError
      ? <Empty title="This screen could not be read" tone="bad">{screen.error.message}</Empty>
      : <Empty title="Reading the screen"><Spinner /></Empty>;
  }
  const task = d.task;
  const stuck = !!task && STUCK.includes(task.status);
  return (
    <article aria-label={d.title} tabIndex={0} className="h-full overflow-y-auto p-5 scrollbar-soft">
      <header className="mb-4">
        <h2 className="t-head">{d.title}</h2>
        <p className="flex flex-wrap items-center gap-x-2 t-small text-ink-faint">
          <span>{d.screen}</span>
          <span>{d.group}</span>
          <TileState state={d.state} />
        </p>
      </header>
      {d.shots.length ? (
        <ul aria-label="Pictures" className="mb-5 flex gap-3 overflow-x-auto pb-2 scrollbar-soft">
          {d.shots.slice(0, 6).map((shot) => (
            <li key={shot.file} className="w-40 shrink-0">
              <figure>
                <img src={shot.url} alt={`Picture of ${d.title}`} loading="lazy" className="w-full rounded-[12px] border border-line shadow-[var(--paper-lift)]" />
                <figcaption className="mt-1 truncate text-[11px] text-ink-faint">{shot.file}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : <p className="mb-5 t-small text-ink-faint">No picture yet.</p>}
      <div className="grid max-w-[72ch] gap-4">
        {d.sheet && <p className="t-body">{d.sheet.job}</p>}
        {task?.say && <p className="t-body text-ink-soft">{task.say}</p>}
        {task && stuck && (
          <div className="flex flex-wrap gap-2">
            <Button onPress={() => act({ do: 'retry', task: task.id })}>Try again</Button>
            {task.status !== 'placeholder' && <Button onPress={() => act({ do: 'placeholder', task: task.id })}>Leave as placeholder</Button>}
          </div>
        )}
        {task && !stuck && !['done', 'cancelled'].includes(task.status) && (
          <div><Button look="danger" onPress={() => act({ do: 'cancel', task: task.id })}>Cancel this screen</Button></div>
        )}
        <Section title="Faults" count={d.faults.length}>
          {d.faults.map((f) => (
            <li key={f.id} className="break-words">
              <b>{f.status}</b> {f.message}
              {(f.expected !== null || f.got !== null) && <span className="block text-ink-faint">Expected: {f.expected ?? 'not said'}. Got: {f.got ?? 'not said'}.</span>}
            </li>
          ))}
        </Section>
        <Section title="Checklist" count={d.checklist.length}>
          {d.checklist.map((row) => {
            const [word, mark] = CHECK_WORDS[row.state] ?? [row.state, 'info' as const];
            return (
              <li key={row.item} className="flex items-start gap-2">
                <StepMark mark={mark} className="mt-[3px]" />
                <p className="min-w-0 break-words">
                  <b>{word}</b> {row.text}
                  {row.message && <span className="text-ink-faint"> {row.message}</span>}
                </p>
              </li>
            );
          })}
        </Section>
        <Section title="Review" count={d.findings.length}>
          {d.findings.map((f, i) => <li key={i} className="break-words"><b>{f.status}</b> {f.note}</li>)}
        </Section>
        <Section title="On this screen" count={d.sheet?.parts.length ?? 0}>
          {d.sheet?.parts.map((p) => <li key={p.id} className="break-words">{p.text}</li>)}
        </Section>
        <Section title="What one can do" count={d.sheet?.actions.length ?? 0}>
          {d.sheet?.actions.map((a) => <li key={a.id} className="break-words">{a.text}</li>)}
        </Section>
      </div>
    </article>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <section>
      <h3 className="mb-1 t-label">{title}</h3>
      <ul className="grid gap-1 t-small">{children}</ul>
    </section>
  );
}
