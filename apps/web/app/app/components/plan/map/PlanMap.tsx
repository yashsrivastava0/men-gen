import { Maximize, Minus, Plus } from "lucide-react";
import {
  type CSSProperties,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { appStyle } from "~/components/phone/Phone";
import type { PreviewModel } from "~/components/phone/types";
import { IconButton } from "~/components/ui/Button";
import { useStill } from "~/lib/media";
import { SPRING } from "~/lib/motion";
import { mapApps, type PlanIndex } from "../planIndex";
import { Camera } from "./camera";
import { Ground } from "./Ground";
import type { Box, Size } from "./layout";
import "./map.css";
import { Names } from "./Names";
import { Pointed } from "./Pointed";
import { Painter } from "./painter";
import { Tiles } from "./Tiles";
import { type Trail, TrailLine, TrailStops } from "./Trail";
import { useMapLayout } from "./useMapLayout";
import { around, fitView, nextTo, reveal, type View, viewOnto, type Way } from "./view";

/** What the rest of the plan can ask of the map. */
export interface MapHandle {
  /** Brings these screens into view, all of them, not larger than is good to read. */
  show: (ids: readonly string[]) => void;
  /** An area or an app, as large as it goes. */
  visit: (id: string) => void;
  /** The camera goes into a screen until it lies at `place`, in pixels of the map's window. */
  enter: (screenId: string, place: Box, how: "rise" | "turn" | "there") => void;
  /** Out again, to where it was. `landing` is called with the screen where it will lie in the end. */
  leave: (screenId: string, landing: (tile: HTMLElement | null) => void) => void;
}

/** Room around the map: over it the head of the sheet, under it the controls. */
const AIR = { x: 24, top: 84, bottom: 62 };
/** The largest a phone gets by zooming, in pixels on the page. */
const CLOSE = 300;
/** The same springs as the phone's own (components/studio/phone.tsx), so the two stay together. */
const RISE = { seconds: 0.8, bounce: SPRING.camera.bounce, straight: true };
const LAND = { seconds: 0.5, bounce: SPRING.camera.bounce, straight: true };

const WAYS: Record<string, Way> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

const same = (a: View, b: View) =>
  Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.z / b.z - 1) < 0.002;

export interface PlanMapProps {
  ref?: Ref<MapHandle>;
  /** The window the map is seen through. */
  size: Size;
  index: PlanIndex;
  model: PreviewModel;
  /** Screens already written; the others are empty frames. */
  written: ReadonlySet<string>;
  /** Only these stay lit, the rest steps back. Null: all of them. */
  lit?: ReadonlySet<string> | null;
  /** A journey: a line through its screens. */
  trail?: Trail | null;
  /** How much of the right side a panel covers. */
  panel?: number;
  onOpen: (screenId: string) => void;
  /** Another view of the plan is on the sheet. */
  hidden?: boolean;
  /** A screen is open over the map: it can be seen but not used. */
  covered?: boolean;
  /** Controls over the map, at the bottom left. */
  children?: ReactNode;
}

/**
 * Every screen of the app on one map to move and zoom, the first thing a person sees of their plan. It
 * fits the window when it opens; the hand, the wheel, two fingers and the keys all move it.
 */
export function PlanMap(props: PlanMapProps) {
  const { ref, size, index, model, written, lit = null, trail = null, panel = 0, onOpen } = props;
  const root = useRef<HTMLElement>(null);
  const [{ camera, painter }] = useState(() => {
    const painter = new Painter();
    const camera = new Camera({
      paint: (view) => painter.paint(view),
      start: () => painter.start(),
      rest: (view) => painter.rest(view),
    });
    return { camera, painter };
  });
  camera.still = useStill();

  const apps = useMemo(() => mapApps(index), [index]);
  /** The free part of the window; the layout does not care whether a panel is open. */
  const { free, room } = useMemo(() => {
    const free = { w: size.w - 2 * AIR.x, h: size.h - AIR.top - AIR.bottom };
    return { free, room: { x: AIR.x, y: AIR.top, w: free.w - panel, h: free.h } };
  }, [size, panel]);
  const layout = useMapLayout(apps, free);
  const home = useMemo(
    () => layout && fitView({ x: 0, y: 0, w: layout.w, h: layout.h }, room, 1),
    [layout, room],
  );

  /** What the camera was fitted to last, and where it was before a screen was opened. */
  const fitted = useRef<{ home: View; size: Size } | null>(null);
  const before = useRef<View | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the marks of a journey are parts to find as well
  useLayoutEffect(() => {
    if (!root.current || !layout) return;
    painter.bind(root.current, layout, size);
    if (fitted.current) painter.paint(camera.view);
  }, [layout, trail, size, painter, camera]);

  // a new window, a panel or a changed plan: whoever saw all of it still does
  useLayoutEffect(() => {
    if (!layout || !home) return;
    camera.look({ map: layout, room, least: home.z, most: Math.max(CLOSE / layout.screen, home.z * 1.6) });
    const last = fitted.current;
    fitted.current = { home, size };
    if (before.current) before.current = home;
    else if (!last || last.size !== size || same(camera.view, home)) camera.jump(home);
    else if (Math.abs(camera.view.z / last.home.z - 1) < 0.02) void camera.glide(home);
  }, [layout, room, home, size, camera]);

  useLayoutEffect(() => (root.current ? camera.attach(root.current) : undefined), [camera]);

  const box = (id: string | null | undefined) => layout?.screens.find((s) => s.id === id);
  const tile = (id: string) =>
    root.current?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`) ?? null;

  const visit = (id: string | undefined) => {
    const place = layout?.areas.find((a) => a.id === id) ?? layout?.apps.find((a) => a.id === id);
    if (place && layout) void camera.glide(fitView(place, room, 220 / layout.screen));
  };

  useImperativeHandle(ref, () => ({
    visit,
    show: (ids) => {
      const all = around(ids.flatMap((id) => box(id) ?? []));
      if (!all || !layout) return;
      const air = layout.screen * 0.7;
      const wide = { x: all.x - air, y: all.y - air, w: all.w + 2 * air, h: all.h + 2 * air };
      void camera.glide(fitView(wide, room, Math.max(1, 200 / layout.screen)));
    },
    enter: (id, place, how) => {
      const at = box(id);
      if (!at) return;
      before.current ??= camera.view;
      painter.enter(true);
      const to = viewOnto(at, place);
      if (how === "there") camera.jump(to);
      else void camera.glide(to, how === "rise" ? RISE : { seconds: 0.5 });
    },
    leave: (id, landing) => {
      const at = box(id);
      const back = before.current ?? home;
      before.current = null;
      painter.enter(false);
      if (!at || !back) {
        landing(null);
        return;
      }
      const to = reveal(back, at, room);
      camera.peek(to, () => landing(tile(id)));
      void camera.glide(to, LAND);
    },
  }));

  const onClick = (e: MouseEvent) => {
    const { target } = e;
    if (!(target instanceof Element) || target.closest("[data-map-control]")) return;
    // the end of a drag is no click
    if (camera.dragged) e.preventDefault();
    else if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
      const id = target.closest<HTMLElement>("[data-tile]")?.dataset.tile;
      const field = target.closest<HTMLElement>("[data-area],[data-app]")?.dataset;
      if (id) {
        e.preventDefault();
        onOpen(id);
      } else visit(field?.area ?? field?.app);
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !layout) return;
    const way = WAYS[e.key];
    const from = box((e.target as HTMLElement).dataset?.tile);
    if (way && from) {
      const next = nextTo(from, layout.screens, way);
      if (next) tile(next.id)?.focus({ preventScroll: true });
    } else if (way) {
      const step = e.shiftKey ? 220 : 80;
      camera.pan(
        way === "left" ? -step : way === "right" ? step : 0,
        way === "up" ? -step : way === "down" ? step : 0,
      );
    } else if (e.key === "+" || e.key === "=") camera.zoom(1.35);
    else if (e.key === "-" || e.key === "_") camera.zoom(1 / 1.35);
    else if (e.key === "0") home && void camera.glide(home);
    else return;
    e.preventDefault();
  };

  /** From afar a screen has no name under it: the one under the pointer, or with the focus, says it. */
  const [hint, setHint] = useState<string | null>(null);
  useLayoutEffect(() => {
    painter.point(box(hint));
  });

  // the one screen that Tab reaches is the last one visited; the map brings it into view
  const onFocus = (e: FocusEvent) => {
    const at = box((e.target as HTMLElement).dataset?.tile);
    if (!at) return;
    root.current?.querySelector('[data-tile][tabindex="0"]')?.setAttribute("tabindex", "-1");
    e.target.setAttribute("tabindex", "0");
    if (!e.target.matches(":focus-visible")) return;
    setHint(at.id);
    const to = reveal(camera.view, at, room);
    if (!same(to, camera.view)) void camera.glide(to, { seconds: 0.36 });
  };
  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
    setHint(e.target.closest<HTMLElement>("[data-tile]")?.dataset.tile ?? null);
  };

  return (
    <section
      ref={root}
      hidden={props.hidden}
      inert={props.covered}
      aria-label="Map of all screens. The arrow keys move it, plus and minus zoom, 0 shows all of it."
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the map
      tabIndex={0}
      onClick={onClick}
      onDoubleClick={(e) => {
        if (e.target instanceof Element && e.target.closest("a,button")) return;
        const b = e.currentTarget.getBoundingClientRect();
        camera.zoom(1.9, { x: e.clientX - b.left, y: e.clientY - b.top });
      }}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={() => setHint(null)}
      onPointerOver={onPointerOver}
      onPointerLeave={() => setHint(null)}
      className="plan-map"
    >
      {layout && (
        <>
          <div data-world="" className="map-world">
            <div
              data-sheet=""
              data-dim={lit ? "" : undefined}
              className="app-screen map-sheet"
              data-dark={model.look?.dark || undefined}
              style={
                {
                  ...appStyle(model),
                  width: layout.w,
                  height: layout.h,
                  "--lift": Math.max(0.8, layout.screen / 24),
                } as CSSProperties
              }
            >
              <Ground layout={layout} />
              <Tiles layout={layout} index={index} model={model} written={written} lit={lit} />
              <div className="map-veil" />
              {trail && <TrailLine key={trail.id} trail={trail} layout={layout} />}
            </div>
          </div>
          <Names layout={layout} index={index} lit={lit} />
          {trail && <TrailStops key={trail.id} trail={trail} />}
          <Pointed entry={index.screen(hint)} written={hint !== null && written.has(hint)} model={model} />
        </>
      )}
      <div data-map-control="" className="map-controls" style={{ right: 12 + panel }}>
        {props.children}
        <div className="paper ml-auto flex rounded-full p-0.5 shadow-[var(--paper-lift)]">
          <IconButton label="Zoom out" keys="−" onClick={() => camera.zoom(1 / 1.5)}>
            <Minus className="h-[18px] w-[18px]" />
          </IconButton>
          <IconButton label="Zoom in" keys="+" onClick={() => camera.zoom(1.5)}>
            <Plus className="h-[18px] w-[18px]" />
          </IconButton>
          <IconButton label="Show all of it" keys="0" onClick={() => home && void camera.glide(home)}>
            <Maximize className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </section>
  );
}
