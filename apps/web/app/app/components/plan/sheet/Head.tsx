import type { Ref } from "react";
import { Segmented } from "~/components/ui/bits";
import type { PlanView } from "../address";
import { FindButton } from "../find/Finder";

/**
 * The head of the sheet, over the map and over every other view: what is on it, the way to find something,
 * and the views. On a narrow sheet the views get a line of their own.
 */
export function Head({
  ref,
  title,
  line,
  view,
  views,
  onView,
  large,
  onFind,
  away,
}: {
  ref: Ref<HTMLElement>;
  title: string;
  line: string;
  view: PlanView;
  views: { id: PlanView; label: string }[];
  onView: (view: PlanView) => void;
  /** Many screens: the search is a field, not only an icon. */
  large: boolean;
  onFind: () => void;
  /** A screen is open over the sheet. */
  away: boolean;
}) {
  return (
    <header
      ref={ref}
      inert={away}
      className="pointer-events-none absolute inset-x-0 top-0 z-[6] @container/sheet bg-[linear-gradient(var(--paper)_calc(100%-16px),transparent)] transition-opacity duration-300 inert:opacity-0"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 px-6 pt-4 pb-4 *:pointer-events-auto @min-[940px]/sheet:flex-nowrap">
        <div className="mr-auto min-w-0 @min-[940px]/sheet:shrink-0">
          <h1 className="t-page tabular">{title}</h1>
          <p className="t-small tabular mt-0.5 text-ink-soft">{line}</p>
        </div>
        <FindButton wide={large} onOpen={onFind} />
        {views.length > 1 && (
          <Segmented
            label="View"
            value={view}
            onChange={onView}
            items={views}
            className="order-last w-full @min-[720px]/sheet:order-none @min-[720px]/sheet:w-auto @min-[720px]/sheet:shrink-0"
          />
        )}
      </div>
    </header>
  );
}
