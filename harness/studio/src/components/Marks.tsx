/** A state shown by shape and colour, never by colour alone. The word stands beside it. */
import { Check, CircleAlert, CircleDashed, CircleMinus, CircleX, Hand, Info, LoaderCircle, OctagonX, SquareDashed } from 'lucide-react';
import { type Mark, type TileMark, tileMark } from '../lib/activity.ts';
import { cn } from '../lib/cn.ts';

const STEP = {
  ok: [Check, 'text-ok-ink', 'passed'],
  bad: [CircleX, 'text-bad-ink', 'failed'],
  skipped: [CircleMinus, 'text-warn-ink', 'did not run'],
  info: [Info, 'text-ink-faint', 'note'],
} as const;

export function StepMark({ mark, className }: { mark: Mark; className?: string }) {
  const [Icon, colour, word] = STEP[mark];
  return <Icon size={14} role="img" aria-label={word} className={cn('shrink-0', colour, className)} />;
}

const TILE: Record<TileMark, [typeof Check, string]> = {
  done: [Check, 'text-ok-ink'],
  working: [LoaderCircle, 'text-sky'],
  waiting: [CircleDashed, 'text-ink-faint'],
  hole: [SquareDashed, 'text-warn-ink'],
  you: [Hand, 'text-warn-ink'],
  blocked: [OctagonX, 'text-bad-ink'],
};

/** The mark and the word of a screen's state. */
export function TileState({ state, className }: { state: string; className?: string }) {
  const mark = tileMark(state);
  const [Icon, colour] = TILE[mark] ?? [CircleAlert, 'text-ink-faint'];
  return (
    <span className={cn('inline-flex items-center gap-1 t-mark text-ink-soft', className)}>
      <Icon size={13} aria-hidden="true" className={cn('shrink-0', colour, mark === 'working' && 'animate-spin [animation-duration:2.4s]')} />
      {state}
    </span>
  );
}
