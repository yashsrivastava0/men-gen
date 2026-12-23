import { AppWindow, Smartphone } from "lucide-react";
import { memo } from "react";
import type { PlanIndex } from "../planIndex";
import type { MapLayout, PlacedScreen, TileKind } from "./layout";

const KINDS: readonly TileKind[] = ["phone", "web"];

/**
 * The words on the map, over it and at their own size (painter.ts puts them in place). Everything here is
 * said by the links underneath as well, so a screen reader does not hear it twice.
 */
export const Names = memo(function Names({
  layout,
  index,
  lit,
}: {
  layout: MapLayout;
  index: PlanIndex;
  lit: ReadonlySet<string> | null;
}) {
  /** Nothing that is lit lies in it: its name steps back with it. */
  const dim = (part: (s: PlacedScreen) => boolean) =>
    (lit !== null && !layout.screens.some((s) => part(s) && lit.has(s.id))) || undefined;
  return (
    <div aria-hidden="true">
      {KINDS.map((kind) => (
        <div key={kind} className="map-names" data-names={kind}>
          {layout.screens
            .filter((s) => s.kind === kind)
            .map(({ id }) => {
              const screen = index.screen(id)?.screen;
              return (
                <div
                  key={id}
                  className="map-name"
                  data-at={id}
                  data-dim={lit?.has(id) === false || undefined}
                >
                  <span>
                    <b>{screen?.name}</b>
                    <i>{screen?.purpose}</i>
                  </span>
                </div>
              );
            })}
        </div>
      ))}
      {layout.areas.map((a) => (
        <button
          key={a.id}
          type="button"
          tabIndex={-1}
          className="map-area"
          data-area={a.id}
          data-dim={dim((s) => s.areaId === a.id)}
        >
          <span className="line-clamp-2">
            {a.name}
            {/* stays with the last word */}
            {"\u00a0"}
            <span className="tabular text-[0.88em] font-[560] text-ink-faint">{a.count}</span>
          </span>
        </button>
      ))}
      {layout.apps
        .filter((a) => a.head > 0)
        .map((a) => {
          const Icon = a.kind === "web" ? AppWindow : Smartphone;
          return (
            <button
              key={a.id}
              type="button"
              tabIndex={-1}
              className="map-app"
              data-app={a.id}
              data-dim={dim((s) => s.appId === a.id)}
            >
              <Icon className="h-[1.1em] w-[1.1em] text-tone-ink" strokeWidth={2.2} />
              {a.name}
              <span className="tabular text-[0.8em] font-[560] text-ink-faint">{a.count}</span>
            </button>
          );
        })}
    </div>
  );
});
