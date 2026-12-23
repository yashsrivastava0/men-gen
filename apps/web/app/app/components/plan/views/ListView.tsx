import { AppWindow, Smartphone } from "lucide-react";
import type { ReactNode } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { drawScreen } from "~/session/model";
import { Tick } from "../areas/Tick";
import type { Looked } from "../areas/useLooked";
import type { PlanIndex, ScreenEntry } from "../planIndex";

const COLUMNS = 4;

/**
 * The same screens as on the map, as a table to read from top to bottom: what each is for and who uses it.
 * A screen grows out of its small picture here, as it does out of its tile on the map.
 */
export function ListView({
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
  /** The areas ticked off so far; null when the plan is too small for that. */
  looked: Looked | null;
  onOpen: (screenId: string) => void;
}) {
  const only = (screens: ScreenEntry[]) => (lit ? screens.filter((s) => lit.has(s.screen.id)) : screens);
  const rows = (screens: ScreenEntry[]) =>
    screens.map((entry) => (
      <Row
        key={entry.screen.id}
        entry={entry}
        who={index.who(entry.screen.roleIds)}
        model={model}
        written={written.has(entry.screen.id)}
        onOpen={onOpen}
      />
    ));
  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr className="t-small sticky top-0 z-10 bg-paper text-ink-faint shadow-[0_1px_0_var(--paper-line)] *:py-2 *:font-[560]">
          <th scope="col" className="w-20 pl-6">
            <span className="sr-only">Picture</span>
          </th>
          <th scope="col" className="w-[27%] pr-4">
            Screen
          </th>
          <th scope="col" className="pr-6">
            What it is for
          </th>
          <th scope="col" className="hidden w-[23%] pr-6 @min-[720px]/sheet:table-cell">
            Who uses it
          </th>
        </tr>
      </thead>
      {index.apps.map(({ app, areas, later }) => {
        const shown = areas.flatMap(({ area, screens }) => {
          const mine = only(screens);
          return mine.length > 0 ? [{ area, screens: mine }] : [];
        });
        const waiting = only(later);
        if (shown.length + waiting.length === 0) return null;
        return [
          index.apps.length > 1 && <AppRow key={app.id} name={app.name} web={app.kind === "web"} />,
          ...shown.map(({ area, screens }) => (
            <tbody key={`${app.id}-${area.id}`}>
              <AreaRow name={area.name} purpose={area.purpose} many={screens.length}>
                {looked && (
                  <Tick
                    on={looked.areas.has(area.id)}
                    label="Looked at"
                    of={area.name}
                    onChange={() => looked.toggle(area.id)}
                  />
                )}
              </AreaRow>
              {rows(screens)}
            </tbody>
          )),
          waiting.length > 0 && (
            <tbody key={`${app.id}-later`}>
              <AreaRow name="For later" purpose="Not in the first version" many={waiting.length} />
              {rows(waiting)}
            </tbody>
          ),
        ];
      })}
    </table>
  );
}

function AppRow({ name, web }: { name: string; web: boolean }) {
  const Icon = web ? AppWindow : Smartphone;
  return (
    <tbody>
      <tr>
        <th scope="rowgroup" colSpan={COLUMNS} className="px-6 pt-9">
          <span className="t-head flex items-center gap-2.5">
            <Icon className="h-5 w-5 text-tone-ink" strokeWidth={2.2} aria-hidden="true" />
            {name}
          </span>
        </th>
      </tr>
    </tbody>
  );
}

function AreaRow({
  name,
  purpose,
  many,
  children,
}: {
  name: string;
  purpose?: string | undefined;
  many: number;
  children?: ReactNode;
}) {
  return (
    <tr>
      <th scope="rowgroup" colSpan={COLUMNS} className="px-6 pt-6 pb-2.5">
        <span className="flex items-end gap-4">
          <span className="min-w-0 flex-1">
            <span className="t-lead">
              {name} <span className="t-small tabular text-ink-faint">{many}</span>
            </span>
            {purpose && <span className="t-small block text-ink-soft">{purpose}</span>}
          </span>
          {children}
        </span>
      </th>
    </tr>
  );
}

function Row({
  entry: { screen, app, later },
  who,
  model,
  written,
  onOpen,
}: {
  entry: ScreenEntry;
  who: string[];
  model: PreviewModel;
  written: boolean;
  onOpen: (screenId: string) => void;
}) {
  const web = app.kind === "web";
  return (
    <tr className="relative border-t border-line transition-colors duration-150 hover:bg-hover">
      <td className="w-20 py-2.5 pl-6">
        <span data-tile={screen.id} className={cn("block", web ? "w-[52px]" : "ml-2.5 w-[27px]")}>
          {written ? (
            <ScreenTile screen={drawScreen(model, screen)} kind={app.kind} model={model} className="w-full" />
          ) : (
            <span
              className={cn(
                "block rounded-[5px] border border-dashed border-tone-rim",
                web ? "aspect-[16/10.4]" : "aspect-[9/19.4]",
              )}
            />
          )}
        </span>
      </td>
      <th scope="row" className="py-2.5 pr-4 font-normal">
        <a
          data-entry={screen.id}
          href={`?view=list&screen=${encodeURIComponent(screen.id)}`}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onOpen(screen.id);
          }}
          // the whole row is the target
          className={cn("t-label after:absolute after:inset-0 after:content-['']", later && "text-ink-soft")}
        >
          {screen.name}
        </a>
        {!written && <span className="t-small block text-ink-faint">Not written yet</span>}
      </th>
      <td className="t-body py-2.5 pr-6 text-ink-soft">
        {screen.purpose}
        <span className="t-small mt-0.5 block text-ink-faint @min-[720px]/sheet:hidden">
          {who.join(", ")}
        </span>
      </td>
      <td className="t-small hidden py-2.5 pr-6 text-ink-soft @min-[720px]/sheet:table-cell">
        {who.join(", ")}
      </td>
    </tr>
  );
}
