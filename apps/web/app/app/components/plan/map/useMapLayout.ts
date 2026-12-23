import { type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type Arrangement, arrange, type MapApp, type MapLayout, place, type Size } from "./layout";

/** How large an element is, from the first frame on. Null while it is not on the page. */
export function useSize(ref: RefObject<HTMLElement | null>): Size | null {
  const [size, setSize] = useState<Size | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      // hidden behind another view it has no size; it keeps the last one
      if (w > 0 && h > 0) setSize((s) => (s?.w === w && s.h === h ? s : { w, h }));
    };
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return size;
}

const similar = (a: number, b: number) => Math.abs(a - b) < b * 0.05;

/**
 * The layout for this window. The arrangement stays as it is while the window keeps its shape and the plan
 * its areas, so a screen that is added finds its place among the others and nothing else moves.
 */
export function useMapLayout(apps: readonly MapApp[], room: Size | null): MapLayout | null {
  const kept = useRef<{ room: Size; areas: Set<string>; arrangement: Arrangement } | null>(null);
  return useMemo(() => {
    if (!room || apps.every((a) => a.areas.length === 0)) return null;
    const areas = apps.flatMap((a) => a.areas.map((x) => x.id));
    const before = kept.current;
    if (
      !before ||
      !similar(room.w, before.room.w) ||
      !similar(room.h, before.room.h) ||
      areas.some((id) => !before.areas.has(id))
    )
      kept.current = { room, areas: new Set(areas), arrangement: arrange(apps, room) };
    return kept.current ? place(apps, kept.current.arrangement) : null;
  }, [apps, room]);
}
