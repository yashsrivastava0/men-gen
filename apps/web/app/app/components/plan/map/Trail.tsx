import { memo } from "react";
import { cascade } from "~/lib/motion";
import type { PlanJourney } from "~/session/types";
import type { MapLayout } from "./layout";
import { hops } from "./trailPath";

/** A journey on the map: which screens, in which order. Steps without a screen are only in the list. */
export interface Trail {
  id: string;
  /** Per screen the numbers of its steps ("3, 9" when the journey comes by twice). */
  stops: { screenId: string; steps: number[] }[];
  /** The screens one after the other. */
  way: string[];
  /** The step the person stands at. */
  at: number | null;
}

export function trailOf(journey: PlanJourney, at: number | null): Trail {
  const stops = new Map<string, number[]>();
  const way: string[] = [];
  journey.steps.forEach(({ screenId }, i) => {
    if (!screenId) return;
    stops.set(screenId, [...(stops.get(screenId) ?? []), i + 1]);
    if (way.at(-1) !== screenId) way.push(screenId);
  });
  return {
    id: journey.id,
    stops: [...stops].map(([screenId, steps]) => ({ screenId, steps })),
    way,
    at,
  };
}

/** The line, on the land: a hop from each screen to the next, in order. */
export const TrailLine = memo(function TrailLine({ trail, layout }: { trail: Trail; layout: MapLayout }) {
  const boxes = trail.way.flatMap((id) => layout.screens.find((s) => s.id === id) ?? []);
  return (
    <svg
      aria-hidden="true"
      data-lines=""
      className="map-trail"
      width={layout.w}
      height={layout.h}
      viewBox={`0 0 ${layout.w} ${layout.h}`}
    >
      {hops(boxes).map((d, i) => (
        <g key={d} style={{ animationDelay: `${0.12 + cascade(i, 0.05, 14)}s` }}>
          <path d={d} className="map-trail-edge" />
          <path d={d} className="map-trail-line" />
        </g>
      ))}
    </svg>
  );
});

/** The numbers, at their own size on the upper edge of each screen. */
export const TrailStops = ({ trail }: { trail: Trail }) => (
  <div aria-hidden="true" className="map-stops" data-names="stops">
    {trail.stops.map(({ screenId, steps }) => (
      <span key={screenId} data-at={screenId} data-edge="top" className="map-stop">
        <span
          className="map-number tabular"
          data-now={trail.at !== null && steps.includes(trail.at) ? "" : undefined}
          style={{ animationDelay: `${0.1 + cascade((steps[0] ?? 1) - 1, 0.05, 14)}s` }}
        >
          {steps.join(", ")}
        </span>
      </span>
    ))}
  </div>
);
