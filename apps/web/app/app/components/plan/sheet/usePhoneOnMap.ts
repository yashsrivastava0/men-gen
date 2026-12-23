import { type RefObject, useCallback, useLayoutEffect, useRef } from "react";
import { usePhoneMoves } from "~/components/studio/phone";
import { useStill } from "~/lib/media";
import { useDrawing, useStudio, useStudioEvents } from "~/session/session";
import type { StudioEvent } from "~/session/types";
import type { MapHandle } from "../map/PlanMap";
import type { PlanIndex } from "../planIndex";
import { boxIn } from "../screen/Stand";

/** From the phone to the map: the same time as from a tile to the phone. */
const SECONDS = 0.8;

/**
 * The phone of the page and the map of its screens are the same app, and the person sees it.
 *
 * When the map appears while the phone stands on the stage (the plan was still being decided, or the person
 * comes from another step), the phone becomes one of the screens: the camera starts inside that screen and
 * draws back while the phone shrinks into its place. When the approved plan goes to the build, the phone
 * rises from there again.
 */
export function usePhoneOnMap({
  mapped,
  ready,
  sheet,
  map,
  index,
}: {
  /** The map is drawn. */
  mapped: boolean;
  /** It is what is on the sheet, and nothing lies over it. */
  ready: boolean;
  sheet: RefObject<HTMLElement | null>;
  map: RefObject<MapHandle | null>;
  index: PlanIndex;
}) {
  const { settleInto, riseFrom } = usePhoneMoves();
  const still = useStill();
  const drawing = useDrawing();
  const sketched = useStudio((s) => s.sketch?.screenId);
  /** The screen that the phone shows, as a screen of the plan. A web page is no phone. */
  const shown = () => {
    const showing = sketched ?? drawing?.heroScreen;
    const screen = index.screens.find((s) => s.screen.previewId === showing) ?? index.screens[0];
    return screen?.app.kind === "phone" ? screen.screen.id : null;
  };

  const arrived = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, with what is known when the map appears
  useLayoutEffect(() => {
    const on = sheet.current;
    if (arrived.current || !mapped || !on) return;
    arrived.current = true;
    const phone = document.querySelector<HTMLElement>("[data-phone]");
    const id = shown();
    if (!ready || still || !id || !phone || getComputedStyle(phone).visibility === "hidden") return;
    // the step itself is still sliding in: the place is where the sheet will lie in the end
    const late = on.getBoundingClientRect().top - restingTop(on);
    map.current?.enter(id, boxIn(phone, on), "there");
    map.current?.leave(
      id,
      (tile) => {
        const at = tile?.getBoundingClientRect();
        const place = at && new DOMRect(at.x, at.y - late, at.width, at.height);
        settleInto(place ? { getBoundingClientRect: () => place } : null, { seconds: SECONDS, now: true });
      },
      SECONDS,
    );
  }, [mapped]);

  const leave = useRef(() => {});
  useLayoutEffect(() => {
    leave.current = () => {
      const on = sheet.current;
      const id = shown();
      const tile = id && on?.querySelector(`[data-map] [data-tile="${CSS.escape(id)}"]`);
      if (!ready || !tile || !on) return;
      // a tile that is not in sight now is no place to come from
      const [a, b] = [tile.getBoundingClientRect(), on.getBoundingClientRect()];
      if (a.left > b.left && a.right < b.right && a.top > b.top && a.bottom < b.bottom) riseFrom(tile);
    };
  });
  // heard before the page itself goes on to the next step
  useStudioEvents(
    useCallback((events: StudioEvent[]) => {
      if (events.some((e) => e.type === "handover" && e.handover.to === "build")) leave.current();
    }, []),
  );
}

/** Where the top of an element is without the transforms around it. */
function restingTop(el: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null)
    top += node.offsetTop;
  return top;
}
