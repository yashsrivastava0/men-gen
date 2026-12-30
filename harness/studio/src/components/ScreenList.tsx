/** The screens by group, each with its state and newest picture. */
import { byGroup } from '../lib/activity.ts';
import { cn } from '../lib/cn.ts';
import { useLive } from '../lib/live.ts';
import { tabId, useUi } from '../lib/ui.ts';
import { TileState } from './Marks.tsx';
import { Empty } from './ui/Button.tsx';

export function ScreenList() {
  const tiles = useLive((s) => s.envelope?.snapshot.tiles);
  const active = useUi((s) => s.active);
  const open = useUi((s) => s.open);
  if (!tiles?.length) return <Empty title="No screens yet">The screens appear when the plan is read.</Empty>;
  return (
    <div className="h-full overflow-y-auto pb-3 scrollbar-soft">
      {byGroup(tiles).map(([group, screens]) => (
        <section key={group} aria-label={group}>
          <h3 className="flex items-baseline justify-between gap-2 px-3 pt-3 pb-1 t-mark text-ink-faint">
            <span className="truncate">{group}</span>
            <span className="shrink-0 tabular">{screens.filter((t) => t.state === 'done').length} of {screens.length} done</span>
          </h3>
          <ul>
            {screens.map((t) => {
              const current = active === tabId({ kind: 'screen', id: t.screen });
              return (
                <li key={t.screen}>
                  <button
                    type="button"
                    aria-current={current || undefined}
                    onClick={() => open({ kind: 'screen', id: t.screen })}
                    className={cn('flex w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-hover focus-visible:-outline-offset-2', current && 'bg-sunk')}
                  >
                    <span className="grid h-12 w-7 shrink-0 place-items-center overflow-hidden rounded-[5px] border border-line bg-row">
                      {t.shot
                        ? <img src={t.shot} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
                        : <span className="text-[9px] leading-tight text-ink-faint [writing-mode:vertical-rl]">{t.screen}</span>}
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="truncate t-small">{t.title}</span>
                      <TileState state={t.state} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
