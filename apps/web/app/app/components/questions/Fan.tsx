import { spring } from "motion/react";
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import type { SizeId } from "~/session/types";
import { useAsking } from "./store";
import { type Box, fanOut, type Lying, SCREENS, SHEET } from "./wings";

/** The springs run in the browser's compositor, not in our code: 48 screens move without a dropped frame. */
const OUT = spring(0.5, 0.2).toString();
const IN = spring(0.34, 0).toString();

/** At rest a few lie under the phone and look out a little. */
const RESTING = 6;

/**
 * How big the app is, as a picture: about as many blank screens as it will have spread out behind the
 * phone. Decoration for the size card next to it, which says the same in words.
 */
export function Fan({ chosen }: { chosen: boolean }) {
  const size = useAsking((s) => s.size);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<{ stage: Box; phone: Box } | null>(null);
  useEffect(() => {
    const stage = box.current;
    // the place of the phone comes right after this one (index.tsx)
    const phone = stage?.nextElementSibling;
    if (!stage || !phone) return;
    const size = (el: Element): Box => ({ w: el.clientWidth, h: el.clientHeight });
    const watch = new ResizeObserver(() => setRoom({ stage: size(stage), phone: size(phone) }));
    watch.observe(stage);
    watch.observe(phone);
    return () => watch.disconnect();
  }, []);

  const places = useMemo(() => {
    if (!room) return null;
    const of = (id: SizeId) => fanOut(SCREENS[id], room.stage, room.phone);
    return { small: of("small"), medium: of("medium"), large: of("large") };
  }, [room]);

  const out = chosen || !size ? null : places?.[size];
  return (
    <div
      ref={box}
      aria-hidden="true"
      data-fan={out ? size : ""}
      className="absolute inset-0 isolate overflow-clip"
    >
      <svg className="absolute h-0 w-0" role="presentation">
        <defs>
          {BLANKS.map((rows, i) => (
            <symbol key={i} id={`blank-${i}`} viewBox="0 0 104 224">
              <rect width="104" height="224" rx="13" fill="var(--paper-row)" />
              {rows}
            </symbol>
          ))}
        </defs>
      </svg>
      {room &&
        Array.from({ length: SCREENS.large }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 104 224"
            width={SHEET.w}
            height={SHEET.h}
            className="absolute top-1/2 left-1/2 rounded-[13px] will-change-transform"
            style={lie(out?.[i], i, chosen, room.phone.w)}
            role="presentation"
          >
            <use href={`#blank-${(Math.floor(i / 2) + (i % 2) * 2) % BLANKS.length}`} />
          </svg>
        ))}
    </div>
  );
}

/** Where a screen lies now: out in the wings, or under the phone. */
function lie(place: Lying | undefined, i: number, chosen: boolean, phone: number): CSSProperties {
  const side = i % 2 === 0 ? -1 : 1;
  const deep = Math.floor(i / 2);
  const peeks = !place && !chosen && i < RESTING;
  const at = place ?? {
    x: peeks ? side * (phone / 2 - 12 + deep * 13) : 0,
    y: peeks ? 24 - deep * 16 : 0,
    turn: peeks ? side * (4 + deep * 3.5) : 0,
    scale: peeks ? 0.98 - deep * 0.06 : 0.7,
    column: 0,
  };
  const wait = place ? place.column * 40 + (deep % 6) * 12 : 0;
  return {
    marginLeft: -SHEET.w / 2,
    marginTop: -SHEET.h / 2,
    transform: `translate3d(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px, 0) rotate(${at.turn.toFixed(2)}deg) scale(${at.scale.toFixed(3)})`,
    opacity: place || peeks ? 1 : 0,
    zIndex: SCREENS.large - i,
    transition: `transform ${place ? OUT : IN} ${wait}ms, opacity ${place ? "120ms" : "260ms"} ease-out ${wait}ms`,
    boxShadow: "var(--paper-lift)",
  };
}

const line = (x: number, y: number, w: number, h = 5) => (
  <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={h / 2} fill="var(--paper-line-strong)" />
);
const block = (x: number, y: number, w: number, h: number, fill = "var(--paper-sunk)") => (
  <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx="7" fill={fill} />
);

/** Four blank screens, so a crowd of them does not look like one stamp: a list, a page, a form, a month. */
const BLANKS = [
  [
    line(12, 22, 44, 7),
    ...[46, 82, 118, 154].flatMap((y) => [
      block(12, y, 80, 30),
      line(20, y + 9, 34),
      line(20, y + 18, 22, 3),
    ]),
  ],
  [
    block(12, 20, 80, 62, "var(--tone-wash)"),
    line(12, 96, 56, 7),
    line(12, 112, 78, 4),
    line(12, 122, 70, 4),
    line(12, 132, 48, 4),
    block(12, 184, 80, 20, "var(--tone-rim)"),
  ],
  [
    line(12, 22, 36, 7),
    ...[48, 84, 120].flatMap((y) => [line(12, y, 24, 3), block(12, y + 8, 80, 20)]),
    block(12, 184, 80, 20, "var(--tone-wash)"),
  ],
  [
    line(12, 22, 50, 7),
    block(12, 44, 38, 34, "var(--tone-wash)"),
    block(54, 44, 38, 34),
    block(12, 88, 80, 64),
    ...[166, 184].map((y) => line(12, y, 66)),
  ],
];
