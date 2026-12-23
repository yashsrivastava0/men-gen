import { useRef } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel } from "~/components/phone/types";
import { drawScreen } from "~/session/model";
import type { ScreenEntry } from "../planIndex";

/**
 * The screen under the pointer: a copy of it that lifts, and a chip with its name while the map is too far
 * away to write names. Both lie over the map (painter.ts puts them in place), so the map itself does not
 * have to be drawn again wherever the pointer goes.
 */
export function Pointed({
  entry,
  written,
  model,
}: {
  entry: ScreenEntry | undefined;
  written: boolean;
  model: PreviewModel;
}) {
  // the last one stays in the page while it fades
  const last = useRef({ entry, written });
  if (entry) last.current = { entry, written };
  const { screen, app } = last.current.entry ?? {};
  const shown = entry ? "" : undefined;
  return (
    <div aria-hidden="true">
      <div data-lift="" data-on={shown} className="map-lift" data-kind={app?.kind}>
        {screen && last.current.written && (
          <ScreenTile
            key={screen.id}
            screen={drawScreen(model, screen)}
            kind={app?.kind}
            model={model}
            className="tile"
          />
        )}
      </div>
      <div data-hint="" data-on={shown} className="map-hint">
        {screen?.name}
      </div>
    </div>
  );
}
