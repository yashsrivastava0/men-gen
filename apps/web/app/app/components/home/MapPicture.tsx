import { AppWindow, Smartphone } from "lucide-react";
import { type CSSProperties, useMemo, useRef } from "react";
import { appStyle } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { Ground } from "~/components/plan/map/Ground";
import type { Size } from "~/components/plan/map/layout";
import "~/components/plan/map/map.css";
import { Tiles } from "~/components/plan/map/Tiles";
import { useMapLayout, useSize } from "~/components/plan/map/useMapLayout";
import { mapApps, type PlanIndex } from "~/components/plan/planIndex";
import { useAlive } from "./useAlive";
import "./map-picture.css";

/**
 * The map of a plan as the project page draws it (the same land, screens and arrangement), but standing
 * still: on a page that scrolls, a map that takes the wheel would hold the visitor up. It is a picture for
 * the eye; the page says the same in words next to it and links to the map that can be used.
 *
 * Until it knows its own size it is laid out for `room` and scaled to fit, so it is there without a script.
 */
export function MapPicture({
  index,
  model,
  written,
  lit = null,
  named = true,
  room,
  late = false,
  className,
}: {
  index: PlanIndex;
  model: PreviewModel;
  /** Screens already drawn; the others are empty frames. */
  written: ReadonlySet<string>;
  /** Only these stay lit, the rest steps back. Null: all of them. */
  lit?: ReadonlySet<string> | null;
  /** Its names are written on it. */
  named?: boolean;
  room: Size;
  /** The screens themselves are drawn once the page is alive: a large map is a lot of HTML. */
  late?: boolean;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const alive = useAlive();
  const size = useSize(box);
  const free = useMemo(() => size ?? room, [size, room]);
  const apps = useMemo(() => mapApps(index), [index]);
  const layout = useMapLayout(apps, free);
  const dim = (part: (s: { areaId: string; appId: string }) => boolean) =>
    (lit !== null && !layout?.screens.some((s) => part(s) && lit.has(s.id))) || undefined;
  return (
    <div ref={box} inert aria-hidden="true" className={`map-picture ${className ?? ""}`}>
      {layout && (
        <div
          className="app-screen map-sheet map-picture-sheet"
          data-dark={model.look?.dark || undefined}
          data-dim={lit ? "" : undefined}
          data-unnamed={named ? undefined : ""}
          style={
            {
              ...appStyle(model),
              width: layout.w,
              height: layout.h,
              "--w": `${layout.w}px`,
              "--h": `${layout.h}px`,
              "--lift": Math.max(0.8, layout.screen / 24),
            } as CSSProperties
          }
        >
          <Ground layout={layout} />
          {(alive || !late) && (
            <Tiles layout={layout} index={index} model={model} written={written} lit={lit} />
          )}
          <div className="map-veil" />
          {layout.areas.map((a) => (
            <p
              key={a.id}
              className="map-picture-area"
              data-dim={dim((s) => s.areaId === a.id)}
              style={{ left: a.x + layout.pad, top: a.y, width: a.w - 2 * layout.pad, height: a.head }}
            >
              <span>
                {a.name} <i className="tabular">{a.count}</i>
              </span>
            </p>
          ))}
          {layout.apps
            .filter((a) => a.head > 0)
            .map((a) => {
              const Icon = a.kind === "web" ? AppWindow : Smartphone;
              return (
                <p
                  key={a.id}
                  className="map-picture-app"
                  data-dim={dim((s) => s.appId === a.id)}
                  style={{ left: a.x + layout.pad, top: a.y, height: a.head }}
                >
                  <Icon className="h-[1.1em] w-[1.1em] text-tone-ink" strokeWidth={2.2} />
                  {a.name} <i className="tabular">{a.count}</i>
                </p>
              );
            })}
          {layout.screen > 58 &&
            layout.screens.map((s) => (
              <p
                key={s.id}
                className="map-picture-name"
                style={{
                  left: s.x - layout.screen * 0.08,
                  top: s.y + s.h,
                  width: s.w + layout.screen * 0.16,
                }}
              >
                {index.screen(s.id)?.screen.name}
              </p>
            ))}
        </div>
      )}
    </div>
  );
}
