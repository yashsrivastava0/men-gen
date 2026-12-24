import { AppWindow, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { drawScreen } from "~/session/model";
import { Tick } from "../areas/Tick";
import type { Looked } from "../areas/useLooked";
import type { PlanIndex, ScreenEntry } from "../planIndex";

/**
 * The map for a phone: the same fields, one under the other. The screens of an area lie side by side and are
 * moved with the thumb; nothing has to be pinched.
 */
export function ScreenRows({
  index,
  model,
  written,
  lit,
  looked,
  onOpen,
}: {
  index: PlanIndex;
  model: PreviewModel;
  written: ReadonlySet<string>;
  /** Only these, when a filter is on. */
  lit: ReadonlySet<string> | null;
  looked: Looked | null;
  onOpen: (screenId: string) => void;
}) {
  const strip = (screens: ScreenEntry[]) =>
    screens
      .filter((s) => !lit || lit.has(s.screen.id))
      .map((entry) => (
        <OneScreen
          key={entry.screen.id}
          entry={entry}
          model={model}
          written={written.has(entry.screen.id)}
          onOpen={() => onOpen(entry.screen.id)}
        />
      ));
  return index.apps.map(({ app, areas, later }) => {
    const fields = areas.map((a) => ({ ...a, tiles: strip(a.screens) })).filter((a) => a.tiles.length > 0);
    const waiting = strip(later);
    if (fields.length + waiting.length === 0) return null;
    const Icon = app.kind === "web" ? AppWindow : Smartphone;
    return (
      <section key={app.id} aria-label={app.name || "Screens"} className="px-3 pb-5">
        {index.apps.length > 1 && (
          <h2 className="t-head flex items-center gap-2 px-1.5 pt-1 pb-2.5">
            <Icon className="h-5 w-5 text-tone-ink" strokeWidth={2.2} aria-hidden="true" />
            {app.name}
          </h2>
        )}
        <div className="space-y-2.5">
          {fields.map(({ area, tiles }) => (
            <Field
              key={area.id}
              id={area.id}
              name={area.name}
              tiles={tiles}
              tick={
                looked && (
                  <Tick
                    on={looked.areas.has(area.id)}
                    label="Looked at"
                    of={area.name}
                    onChange={() => looked.toggle(area.id)}
                  />
                )
              }
            />
          ))}
          {waiting.length > 0 && <Field name="For later" tiles={waiting} waits />}
        </div>
      </section>
    );
  });
}

function Field({
  id,
  name,
  tiles,
  tick,
  waits,
}: {
  /** The finder brings the area with this id into view. */
  id?: string;
  name: string;
  tiles: ReactNode[];
  tick?: ReactNode;
  waits?: boolean;
}) {
  return (
    <section
      aria-label={name}
      data-row={id}
      className={cn(
        "scroll-mt-2 rounded-[18px] pt-2 pb-3",
        waits ? "border-[1.5px] border-dashed border-tone-rim" : "bg-tone-tint",
      )}
    >
      <div className="flex min-h-9 items-center gap-3 px-4">
        <h3 className="t-lead min-w-0 flex-1">
          {name} <span className="t-small tabular text-ink-faint">{tiles.length}</span>
        </h3>
        {tick}
      </div>
      <ul className="scrollbar-none flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pt-1.5 pb-1">
        {tiles}
      </ul>
    </section>
  );
}

function OneScreen({
  entry: { screen, app, later },
  model,
  written,
  onOpen,
}: {
  entry: ScreenEntry;
  model: PreviewModel;
  written: boolean;
  onOpen: () => void;
}) {
  const web = app.kind === "web";
  const corner = web ? "rounded-[5px]" : "rounded-[15.5px]";
  return (
    <li className={cn("shrink-0 snap-start", web ? "w-[176px]" : "w-[96px]")}>
      <button
        type="button"
        data-entry={screen.id}
        onClick={onOpen}
        className="block w-full rounded-[14px] text-left"
      >
        {written ? (
          <ScreenTile
            screen={drawScreen(model, screen)}
            kind={app.kind}
            model={model}
            className={cn(
              "overflow-visible shadow-[0_6px_14px_-8px_rgb(4_30_52/0.6)]",
              corner,
              web && "outline-1 outline-line",
              later && "opacity-65",
            )}
          />
        ) : (
          <span
            className={cn(
              "block border-[1.5px] border-dashed border-tone-rim bg-row/50",
              corner,
              web ? "aspect-[160/104]" : "aspect-[100/215.6]",
            )}
          />
        )}
        <span className="t-small mt-1.5 line-clamp-2 text-center font-[560] text-balance text-ink">
          {screen.name}
          {!written && <span className="sr-only">, not written yet</span>}
        </span>
      </button>
    </li>
  );
}
