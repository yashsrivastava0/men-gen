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
import type { Box, MapLayout, Size } from "./layout";
import "./map.css";
import { Names } from "./Names";
import { Pointed } from "./Pointed";
import { Painter } from "./painter";
import { Tiles } from "./Tiles";
import { type Trail, TrailLine, TrailStops } from "./Trail";
import { useMapLayout } from "./useMapLayout";
import { around, fitView, keepIn, nextTo, reveal, type View, viewOnto, type Way } from "./view";

/** What the rest of the plan can ask of the map. */
export interface MapHandle {
  /** An area or an app, as large as it goes. */
  visit: (id: string) => void;
  /** The camera goes into a screen until it lies at `place`, in pixels of the map's window. */
  enter: (screenId: string, place: Box, how: "rise" | "turn" | "there") => void;
  /** Out again, to where it was. `landing` is called with the screen where it will lie in the end. */
  leave: (screenId: string, landing: (tile: HTMLElement | null) => void, seconds?: number) => void;
}

/** Room around the map: over it is the head of the sheet, under it are the controls. */
const AIR = { x: 24, top: 4, bottom: 62 };
/** The largest a phone gets by zooming, and when only a few screens are shown, in pixels on the page. */
const CLOSE = 300;
const FRAMED = 150;
/** The same springs as the phone's own (components/studio/phone.tsx), so the two stay together. */
const WITH_PHONE = { bounce: SPRING.camera.bounce, straight: true };
const RISE = { ...WITH_PHONE, seconds: 0.8 };
const LAND = 0.5;

const WAYS: Record<string, Way> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};

/** The names of the areas stay at the top of the window while their screens go under it. */
const NAMES = 40;

/** These screens, all of them, with a little of what is around; no empty window beside the map. */
function viewOf(layout: MapLayout, ids: ReadonlySet<string>, room: Box): View | null {
  const all = around(layout.screens.filter((s) => ids.has(s.id)));
  if (!all) return null;
  const air = layout.screen * 0.6;
  const wide = { x: all.x - air, y: all.y - air, w: all.w + 2 * air, h: all.h + 2 * air };
  const under = { ...room, y: room.y + NAMES, h: room.h - NAMES };
  return keepIn(fitView(wide, under, Math.max(1, FRAMED / layout.screen)), layout, under, 0);
}

const same = (a: View, b: View) =>
  Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.z / b.z - 1) < 0.002;

export interface Panel {
  right: number;
  bottom: number;
}
const NO_PANEL: Panel = { right: 0, bottom: 0 };

export interface PlanMapProps {
  ref?: Ref<MapHandle>;
  /** The window the map is seen through, and how much of its top the head of the sheet covers. */
  size: Size;
  top: number;
  index: PlanIndex;
  model: PreviewModel;
  /** Screens already written; the others are empty frames. */
  written: ReadonlySet<string>;
  /** Only these stay lit, the rest steps back. Null: all of them. */
  lit?: ReadonlySet<string> | null;
  /** The camera shows these screens instead of the whole map, and follows when they change. */
  frame?: ReadonlySet<string> | null;
  /** A journey: a line through its screens. */
  trail?: Trail | null;
  /** How much of the right side, or of the bottom, a panel covers. */
  panel?: Panel;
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
  const {
    ref,
    size,
    top,
    index,
    model,
    written,
    lit = null,
    frame = null,
    trail = null,
    panel = NO_PANEL,
    onOpen,
    hidden,
  } = props;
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
    const free = { w: size.w - 2 * AIR.x, h: size.h - top - AIR.top - AIR.bottom };
    const seen = { w: free.w - panel.right, h: free.h - panel.bottom };
    return { free, room: { x: AIR.x, y: top + AIR.top, ...seen } };
  }, [size, top, panel]);
  const layout = useMapLayout(apps, free);
  const home = useMemo(
    () => layout && fitView({ x: 0, y: 0, w: layout.w, h: layout.h }, room, 1),
    [layout, room],
  );

  /** What the camera was fitted to last, and where it was before a screen was opened. */
  const fitted = useRef<{ goal: View; size: Size; frame: PlanMapProps["frame"] } | null>(null);
  const before = useRef<View | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the marks of a journey are parts to find as well
  useLayoutEffect(() => {
    if (!root.current || !layout) return;
    painter.bind(root.current, layout, size, top);
    if (fitted.current) painter.paint(camera.view);
  }, [layout, trail, size, top, painter, camera]);

  // a new window, a panel, a changed plan or another journey: whoever saw all of it still does
  useLayoutEffect(() => {
    if (!layout || !home) return;
    camera.look({ map: layout, room, least: home.z, most: Math.max(CLOSE / layout.screen, home.z * 1.6) });
    const goal = (frame && viewOf(layout, frame, room)) ?? home;
    const last = fitted.current;
    fitted.current = { goal, size, frame };
    if (before.current) before.current = goal;
    else if (!last || last.size !== size) camera.jump(goal);
    else if (last.frame !== frame || same(camera.heading, last.goal)) void camera.glide(goal);
  }, [layout, room, home, frame, size, camera]);

  // behind another view nothing has a size: it is drawn again when it comes back
  useLayoutEffect(() => {
    if (!hidden && fitted.current) painter.rest(camera.view);
  }, [hidden, painter, camera]);

  useLayoutEffect(() => (root.current ? camera.attach(root.current) : undefined), [camera]);

  const box = (id: string | null | undefined) => layout?.screens.find((s) => s.id === id);
  const tile = (id: string) =>
    root.current?.querySelector<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`) ?? null;

  /** Goes there; while a screen is open the map only keeps it for when it is closed. */
  const go = (to: View) => {
    if (before.current) before.current = to;
    else void camera.glide(to);
  };
  const visit = (id: string | undefined) => {
    const place = layout?.areas.find((a) => a.id === id) ?? layout?.apps.find((a) => a.id === id);
    if (place && layout) go(fitView(place, room, 220 / layout.screen));
  };

  useImperativeHandle(ref, () => ({
    visit,
    enter: (id, place, how) => {
      const at = box(id);
      if (!at) return;
      before.current ??= camera.view;
      painter.enter(true);
      const to = viewOnto(at, place);
      if (how === "there") camera.jump(to);
      else void camera.glide(to, how === "rise" ? RISE : { seconds: 0.5 });
    },
    leave: (id, landing, seconds = LAND) => {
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
      void camera.glide(to, { ...WITH_PHONE, seconds });
    },
  }));

  /** Nearer to the screen with the focus, or to the one closest to the middle; of those that are lit. */
  const nearer = (factor: number) => {
    const focus = box(document.activeElement?.getAttribute("data-tile"));
    const all = layout?.screens.filter((s) => !lit || lit.has(s.id)) ?? [];
    camera.nearer(factor, focus ? [focus] : all);
  };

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
    } else if (e.key === "+" || e.key === "=") nearer(1.35);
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
    // from where the camera is going: it may still be on its way out of a screen
    const to = reveal(camera.heading, at, room);
    if (!same(to, camera.heading)) void camera.glide(to, { seconds: 0.36 });
  };
  const onPointerOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !(e.target instanceof Element)) return;
    setHint(e.target.closest<HTMLElement>("[data-tile]")?.dataset.tile ?? null);
  };

  return (
    <section
      ref={root}
      data-map=""
      hidden={hidden}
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
      <div
        data-map-control=""
        className="map-controls"
        style={{ right: 12 + panel.right, bottom: 12 + panel.bottom }}
      >
        {props.children}
        <div className="paper ml-auto flex rounded-full p-0.5 shadow-[var(--paper-lift)]">
          <IconButton label="Zoom out" keys="−" onClick={() => camera.zoom(1 / 1.5)}>
            <Minus className="h-[18px] w-[18px]" />
          </IconButton>
          <IconButton label="Zoom in" keys="+" onClick={() => nearer(1.5)}>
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
