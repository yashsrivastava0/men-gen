import { type RefObject, useLayoutEffect, useRef } from "react";
import { usePhoneMoves } from "~/components/studio/phone";
import { useStill } from "~/lib/media";
import { useDrawing, useStudio } from "~/session/session";
import type { MapHandle } from "../map/PlanMap";
import type { PlanIndex } from "../planIndex";
import { boxIn } from "../screen/Stand";

/** From the phone to the map: the same time as from a tile to the phone. */
const SECONDS = 0.8;

/**
 * The map appears. If the phone stands on the stage at that moment (the plan was still being decided, or the
 * person comes from another step), it becomes one of the screens: the camera starts inside that screen and
 * draws back while the phone shrinks into its place.
 */
export function useArrival({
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
  const { settleInto } = usePhoneMoves();
  const still = useStill();
  const drawing = useDrawing();
  const sketched = useStudio((s) => s.sketch?.screenId);
  const arrived = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, with what is known when the map appears
  useLayoutEffect(() => {
    if (arrived.current || !mapped || !sheet.current) return;
    arrived.current = true;
    const phone = document.querySelector<HTMLElement>("[data-phone]");
    if (!ready || still || !phone || getComputedStyle(phone).visibility === "hidden") return;
    const showing = sketched ?? drawing?.heroScreen;
    const screen = index.screens.find((s) => s.screen.previewId === showing) ?? index.screens[0];
    if (!screen || screen.app.kind === "web") return;
    const on = sheet.current;
    // the step itself is still sliding in: the place is where the sheet will lie in the end
    const late = on.getBoundingClientRect().top - restingTop(on);
    const { id } = screen.screen;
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
}

/** Where the top of an element is without the transforms around it. */
function restingTop(el: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = el; node; node = node.offsetParent as HTMLElement | null)
    top += node.offsetTop;
  return top;
}
