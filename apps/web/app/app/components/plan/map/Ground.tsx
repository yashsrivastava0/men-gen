import { memo } from "react";
import { coast } from "./coast";
import type { MapLayout } from "./layout";

/** The lines in the water: how far out, as a share of the room there is, and how clear. */
const WATER = [
  [1, 0.26],
  [0.58, 0.46],
  [0.27, 0.8],
] as const;
const MARGIN = 24;

/**
 * What the screens stand on: every app is a piece of land with lines along its coast, as on an old map, and
 * every area a field on it. The screens that wait for a later version stand on a field that is only marked
 * out. The paper of the screens is here once for all of them.
 */
export const Ground = memo(function Ground({ layout }: { layout: MapLayout }) {
  const round = Math.min(18, Math.max(9, layout.screen * 0.2));
  // the lines of two lands never cross
  const reach = layout.apps.length > 1 ? layout.sea / 2 - 2 : 17;
  const width = layout.w + 2 * MARGIN;
  const height = layout.h + 2 * MARGIN;
  return (
    <svg
      aria-hidden="true"
      data-lines=""
      className="absolute"
      style={{ left: -MARGIN, top: -MARGIN, width, height }}
      viewBox={`${-MARGIN} ${-MARGIN} ${width} ${height}`}
    >
      <defs>
        <linearGradient id="tile-paper" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="color-mix(in oklab, var(--accent) 9%, var(--app-paper))" />
          <stop offset="0.32" stopColor="var(--app-paper)" />
          <stop offset="1" stopColor="var(--app-paper-low)" />
        </linearGradient>
      </defs>
      {layout.apps.map((app) => (
        <g key={app.id}>
          {WATER.map(([out, clear]) => (
            <path key={out} d={coast(app.rows, round, out * reach)} className="map-water" opacity={clear} />
          ))}
          <path d={coast(app.rows, round)} className="map-land" />
        </g>
      ))}
      {layout.areas.map((a) => (
        <rect
          key={a.id}
          x={a.x}
          y={a.y}
          width={a.w}
          height={a.h}
          rx={Math.max(5, round - 4)}
          className="map-field"
          data-later={a.later || undefined}
        />
      ))}
    </svg>
  );
});
