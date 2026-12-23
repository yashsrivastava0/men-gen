import { animate, useIsPresent, usePresence } from "motion/react";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import type { PreviewModel, PreviewScreen } from "~/components/phone/types";
import { WebWindow } from "~/components/phone/WebWindow";
import { PhoneSlot, type PhoneView, usePhoneMoves } from "~/components/studio/phone";
import { useStill } from "~/lib/media";
import { SPRING } from "~/lib/motion";
import { drawScreen } from "~/session/model";
import type { Box } from "../map/layout";
import type { MapHandle } from "../map/PlanMap";
import type { menuOf, ScreenEntry } from "../planIndex";

/** What the stand needs from the sheet it is on. */
export interface Ground {
  /** The sheet; places are measured in it. */
  sheet: RefObject<HTMLElement | null>;
  /** The map behind; its camera goes into the screen and out again. Null: another view is on the sheet. */
  map: RefObject<MapHandle | null> | null;
  /** The page opened with this screen: it is there at once, without the way. */
  there: boolean;
  /** How wide the sheet is: on a narrow one the words go under the screen. */
  width: number;
}

/** What stands in the menu of the portal it belongs to. */
export type Menu = ReturnType<typeof menuOf>;

/** The small picture of a screen that can be seen now: on the map or in a list. */
export const tileOf = (sheet: HTMLElement | null, id: string): HTMLElement | null =>
  [...(sheet?.querySelectorAll<HTMLElement>(`[data-tile="${CSS.escape(id)}"]`) ?? [])].find(
    (el) => el.offsetParent !== null,
  ) ?? null;

/** Where something is seen, measured in the sheet. */
export function boxIn(el: Element, sheet: Element): Box {
  const a = el.getBoundingClientRect();
  const b = sheet.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
}

/**
 * A screen of the plan at full size: the phone, or a browser window for a web portal. It grows out of its
 * tile while the camera follows it into the map, and goes back into the tile when it is closed.
 */
export function Stand({
  entry,
  menu,
  model,
  ground: { sheet, map, there },
  over,
}: {
  entry: ScreenEntry;
  menu: Menu;
  model: PreviewModel;
  ground: Ground;
  over?: PhoneView["over"];
}) {
  const here = useIsPresent();
  const { riseFrom, settleInto } = usePhoneMoves();
  const place = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const { id } = entry.screen;
  const web = entry.app.kind === "web";
  const picture = drawScreen(model, entry.screen);

  useLayoutEffect(() => {
    if (!place.current || !sheet.current) return;
    const how = opened.current ? "turn" : there ? "there" : "rise";
    opened.current = true;
    if (how === "rise" && !web) riseFrom(tileOf(sheet.current, id));
    map?.current?.enter(id, boxIn(place.current, sheet.current), how);
    // another window: the map keeps the screen under the phone
    let first = true;
    const watch = new ResizeObserver(() => {
      if (!first && place.current && sheet.current)
        map?.current?.enter(id, boxIn(place.current, sheet.current), "there");
      first = false;
    });
    watch.observe(place.current);
    return () => watch.disconnect();
  }, [id, web, there, sheet, map, riseFrom]);

  useLayoutEffect(() => {
    if (here) return;
    const land = web ? () => {} : settleInto;
    if (map?.current) map.current.leave(id, land);
    else land(tileOf(sheet.current, id));
  }, [here, id, web, map, sheet, settleInto]);

  return web ? (
    <div ref={place} className="aspect-[16/10.4] w-[min(100%-48px,980px)]">
      <WebStand
        key={entry.app.id}
        screen={picture}
        model={model}
        entry={entry}
        menu={menu}
        sheet={sheet}
        there={there}
        over={over}
      />
    </div>
  ) : (
    <div ref={place} className="aspect-[9/19.4] h-[min(100%-52px,760px)]">
      {here && <OnPhone picture={picture} model={model} name={entry.screen.name} over={over} />}
    </div>
  );
}

function OnPhone({
  picture,
  model,
  name,
  over,
}: {
  picture: PreviewScreen;
  model: PreviewModel;
  name: string;
  over: PhoneView["over"];
}) {
  // the same object as long as the picture is the same: the slot compares what it is given
  const shown = useMemo(() => ({ ...model, screens: [picture] }), [model, picture]);
  return (
    <PhoneSlot
      model={shown}
      screenId={picture.id}
      label={`${name}, as it is planned`}
      over={over}
      tilt
      className="h-full"
    />
  );
}

/** A shift and a scale that put the window over its tile. */
interface Way {
  x: number;
  y: number;
  scale: number;
}

/** From its tile (1) to its place (0) or back, with the spring of the camera: the two stay together. */
function fly(node: HTMLElement, way: Way, from: 0 | 1, seconds: number) {
  const put = (k: number) => {
    node.style.transform = `translate(${way.x * k}px,${way.y * k}px) scale(${1 + (way.scale - 1) * k})`;
  };
  put(from);
  return animate(from, 1 - from, {
    ...SPRING.camera,
    visualDuration: seconds,
    restDelta: 0.0004,
    onUpdate: put,
  });
}

/** A browser window has no layer of its own like the phone: it moves here. */
function WebStand({
  screen,
  model,
  entry,
  menu,
  sheet,
  there,
  over,
}: {
  screen: PreviewScreen;
  model: PreviewModel;
  entry: ScreenEntry;
  menu: Menu;
  sheet: RefObject<HTMLElement | null>;
  there: boolean;
  over: PhoneView["over"];
}) {
  const el = useRef<HTMLDivElement>(null);
  const [here, gone] = usePresence();
  const still = useStill();
  const { id } = entry.screen;
  const start = useRef({ id, there: there || still });

  const wayFrom = (tile: HTMLElement | null): Way | null => {
    const node = el.current;
    if (!node || !tile || !sheet.current) return null;
    const a = boxIn(tile, sheet.current);
    const b = boxIn(node, sheet.current);
    return { x: a.x - b.x, y: a.y - b.y, scale: a.w / b.w };
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when it appears
  useLayoutEffect(() => {
    const node = el.current;
    if (!node || start.current.there) return;
    const way = wayFrom(tileOf(sheet.current, start.current.id));
    if (!way) {
      animate(node, { opacity: [0, 1] }, { duration: 0.3 });
      return;
    }
    const move = fly(node, way, 1, 0.8);
    return () => move.stop();
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once, when it goes
  useLayoutEffect(() => {
    if (here) return;
    const node = el.current;
    const way = still ? null : wayFrom(tileOf(sheet.current, id));
    if (!node) return gone();
    if (!way) {
      void animate(node, { opacity: 0 }, { duration: 0.18 }).then(gone);
      return;
    }
    fly(node, way, 0, 0.5);
    void animate(node, { opacity: 0 }, { duration: 0.18, delay: 0.42 }).then(gone);
  }, [here]);

  return (
    <div ref={el} className="origin-top-left">
      <WebWindow
        model={model}
        screen={screen}
        nav={menu}
        address={entry.app.name}
        label={`${entry.screen.name}, as it is planned`}
        over={over}
      />
    </div>
  );
}
