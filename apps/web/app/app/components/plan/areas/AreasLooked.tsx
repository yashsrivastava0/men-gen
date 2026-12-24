import { ChevronDown } from "lucide-react";
import { Ring } from "~/components/ui/bits";
import { Pop } from "~/components/ui/Tip";
import type { PlanIndex } from "../planIndex";
import { Tick } from "./Tick";
import type { Looked } from "./useLooked";

/**
 * How far the person is with reading a large plan, and the list of its areas: a tick for each that is
 * fine, and the way there.
 */
export function AreasLooked({
  index,
  looked,
  short,
  onVisit,
}: {
  index: PlanIndex;
  looked: Looked;
  /** There is only room for the numbers. */
  short?: boolean;
  onVisit: (areaId: string) => void;
}) {
  const areas = index.areas.filter((a) => a.screens.length > 0);
  const done = areas.filter((a) => looked.areas.has(a.area.id)).length;
  return (
    <div className="paper rounded-full p-0.5 shadow-[var(--paper-lift)]">
      <Pop
        title="Areas you have looked at"
        side="top"
        className="w-[min(320px,calc(100vw-24px))] px-0 pt-4 pb-2 [&>h2]:px-5"
        trigger={
          <button
            type="button"
            className="t-mark flex h-9 items-center whitespace-nowrap gap-2 rounded-full pr-2.5 pl-3 text-ink hover:bg-hover focus-visible:rounded-full data-[popup-open]:bg-hover"
          >
            <Ring value={done / Math.max(1, areas.length)} size={18} />
            <span className="tabular">
              {done} of {areas.length}
              <span className={short ? "sr-only" : undefined}> areas looked at</span>
            </span>
            <ChevronDown className="h-4 w-4 text-ink-faint" aria-hidden="true" />
          </button>
        }
      >
        <div className="scrollbar-soft max-h-[min(calc(var(--available-height)-60px),420px)] overflow-y-auto px-2.5">
          {index.apps.map(({ app }) => (
            <section key={app.id} aria-label={app.name || "Areas"}>
              {index.apps.length > 1 && (
                <h3 className="t-small sticky top-0 z-[2] bg-paper px-2.5 pt-3 pb-1 text-ink-faint">
                  {app.name}
                </h3>
              )}
              <ul>
                {areas
                  .filter((a) => a.app.id === app.id)
                  .map(({ area, screens }) => (
                    <li key={area.id} className="flex items-center rounded-[10px] pl-2.5 hover:bg-hover">
                      <Tick
                        quiet
                        on={looked.areas.has(area.id)}
                        label="Looked at"
                        of={area.name}
                        onChange={() => looked.toggle(area.id)}
                      />
                      <button
                        type="button"
                        onClick={() => onVisit(area.id)}
                        className="t-body flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-[10px] px-2.5 text-left"
                      >
                        <span className="min-w-0 flex-1 truncate">{area.name}</span>
                        <span className="t-small tabular text-ink-faint">{screens.length}</span>
                      </button>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </Pop>
    </div>
  );
}
