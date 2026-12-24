import { memo } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { drawScreen } from "~/session/model";
import type { PlanIndex } from "../planIndex";
import type { MapLayout, PlacedScreen } from "./layout";

/** "frame": its place is known, it is not written yet. "later": it waits for a later version. */
type TileState = "frame" | "drawn" | "later";

/**
 * Every screen as a link to itself, area by area. One of them can be reached with the Tab key; from there
 * the arrow keys go on (PlanMap). React draws them once: moving the map does not touch them.
 */
export const Tiles = memo(function Tiles({
  layout,
  index,
  model,
  written,
  lit,
}: {
  layout: MapLayout;
  index: PlanIndex;
  model: PreviewModel;
  written: ReadonlySet<string>;
  lit: ReadonlySet<string> | null;
}) {
  const first = layout.screens[0]?.id;
  return layout.areas.map((area) => (
    <ul key={area.id} aria-label={area.name}>
      {layout.screens
        .filter((s) => s.areaId === area.id)
        .map((box) => {
          const entry = index.screen(box.id);
          if (!entry) return null;
          const state: TileState = !written.has(box.id) ? "frame" : entry.later ? "later" : "drawn";
          return (
            <Tile
              key={box.id}
              box={box}
              name={entry.screen.name}
              picture={drawScreen(model, entry.screen)}
              state={state}
              lit={lit === null ? undefined : lit.has(box.id)}
              reachable={box.id === first}
            />
          );
        })}
    </ul>
  ));
});

const Tile = memo(function Tile({
  box,
  name,
  picture,
  state,
  lit,
  reachable,
}: {
  box: PlacedScreen;
  name: string;
  picture: PreviewScreen;
  state: TileState;
  lit: boolean | undefined;
  reachable: boolean;
}) {
  return (
    <li>
      <a
        href={`?screen=${encodeURIComponent(box.id)}`}
        data-tile={box.id}
        data-kind={box.kind}
        data-state={state}
        data-lit={lit}
        draggable={false}
        tabIndex={reachable ? 0 : -1}
        className="map-tile"
        style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      >
        {/* as text and not as a label: the drawing has a title of its own, which may be another one */}
        <span className="sr-only">
          {name}
          {state === "frame" && ", not written yet"}
        </span>
        <ScreenTile screen={picture} kind={box.kind} />
      </a>
    </li>
  );
});
