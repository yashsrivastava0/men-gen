import { type CSSProperties, useMemo } from "react";
import { Phone } from "~/components/phone/Phone";
import { ScreenTile } from "~/components/phone/ScreenTile";
import { cn } from "~/lib/cn";
import type { SavedProject } from "~/session/projects";
import type { ProjectSummary } from "~/session/status";
import { devicesOf, EMPTY_SCREEN, otherScreens, pictureOf } from "./picture";

/** `n` times the picture's unit. */
const u = (n: number) => `calc(${n.toFixed(3)} * var(--u))`;

/**
 * A project's own picture: its first screen in its own colour, and around it the other apps it has. One phone,
 * a row of phones, or phones in front of pages for a desk, so small, medium and large differ at a glance.
 * They stand on the lower edge, which cuts them off. The class says how high the picture is and, as `--u`, how
 * big its devices are; `fine` draws the first phone as on the stage.
 */
export function Family({
  project,
  summary,
  fine,
  className,
}: {
  project: SavedProject;
  summary: ProjectSummary;
  fine?: boolean;
  className: string;
}) {
  const picture = useMemo(() => pictureOf(project, summary), [project, summary]);
  const devices = useMemo(() => devicesOf(summary), [summary]);
  const others = useMemo(() => otherScreens(picture), [picture]);
  const { model, screenId, reveal } = picture;
  const first = model.screens.find((s) => s.id === screenId) ?? model.screens[0] ?? EMPTY_SCREEN;
  let next = 0;
  return (
    <div aria-hidden="true" className={cn("pointer-events-none relative overflow-hidden", className)}>
      {devices.map((d, i) => {
        const place: CSSProperties = {
          position: "absolute",
          width: u(d.width),
          left: `calc(50% + ${(d.x - d.width / 2).toFixed(3)} * var(--u))`,
          top: u(d.y),
        };
        if (d.main && fine)
          return (
            <Phone
              key={i}
              model={model}
              screenId={first.id}
              {...(reveal === undefined ? {} : { reveal, placeholders: true })}
              still
              style={place}
            />
          );
        return (
          <ScreenTile
            key={i}
            screen={d.main ? first : (others[next++ % others.length] ?? EMPTY_SCREEN)}
            model={model}
            kind={d.kind}
            className={cn(
              "drop-shadow-[0_6px_10px_rgb(8_22_48/0.2)]",
              d.kind === "web" && "overflow-hidden rounded-[6px]",
            )}
            style={place}
          />
        );
      })}
    </div>
  );
}
