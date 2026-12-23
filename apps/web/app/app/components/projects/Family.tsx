import { type CSSProperties, useMemo } from "react";
import { Phone } from "~/components/phone/Phone";
import { ScreenTile } from "~/components/phone/ScreenTile";
import { cn } from "~/lib/cn";
import type { SavedProject } from "~/session/projects";
import type { ProjectSummary } from "~/session/status";
import { devicesOf, EMPTY_SCREEN, otherScreens, pictureOf } from "./picture";

/**
 * A project's own picture: its first screen in its own colour, and around it the other apps it has. One phone,
 * a row of phones, or phones in front of pages for a desk, so small, medium and large differ at a glance.
 * They stand on the lower edge, which cuts them off. `fine` draws the first phone as on the stage.
 */
export function Family({
  project,
  summary,
  height,
  scale = 1,
  fine,
  className,
}: {
  project: SavedProject;
  summary: ProjectSummary;
  /** The picture's height in pixels; the devices are sized by it. */
  height: number;
  /** Smaller devices for a narrow picture. */
  scale?: number;
  fine?: boolean;
  className?: string;
}) {
  const picture = useMemo(() => pictureOf(project, summary), [project, summary]);
  const devices = useMemo(() => devicesOf(summary), [summary]);
  const others = useMemo(() => otherScreens(picture), [picture]);
  const unit = height * scale;
  const { model, screenId, reveal } = picture;
  const first = model.screens.find((s) => s.id === screenId) ?? model.screens[0] ?? EMPTY_SCREEN;
  let next = 0;
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none relative overflow-hidden", className)}
      style={{ height }}
    >
      {devices.map((d, i) => {
        const place: CSSProperties = {
          width: d.width * unit,
          left: `calc(50% + ${(d.x - d.width / 2) * unit}px)`,
          top: d.y * height + (height - unit) * 0.06,
        };
        if (d.main && fine)
          return (
            <Phone
              key={i}
              model={model}
              screenId={first.id}
              {...(reveal === undefined ? {} : { reveal, placeholders: true })}
              still
              className="absolute"
              style={{ ...place, position: "absolute" }}
            />
          );
        const screen = d.main ? first : (others[next++ % others.length] ?? EMPTY_SCREEN);
        return (
          <ScreenTile
            key={i}
            screen={screen}
            model={model}
            kind={d.kind}
            className="absolute drop-shadow-[0_6px_10px_rgb(8_22_48/0.2)]"
            style={{ ...place, ...(screen === EMPTY_SCREEN ? { opacity: 0.72 } : {}) }}
          />
        );
      })}
    </div>
  );
}
