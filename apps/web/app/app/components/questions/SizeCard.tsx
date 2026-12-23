import { useEffect, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { cn } from "~/lib/cn";
import { useSend } from "~/session/session";
import type { SizeId } from "~/session/types";
import { SIZES } from "~/session/wording";
import { CardShell } from "./CardShell";
import { useColumn } from "./column";
import { asking } from "./store";
import { useAnswerKeys } from "./useAnswerKeys";
import { fanOut, SCREENS } from "./wings";

const IDS = Object.keys(SIZES) as SizeId[];

/**
 * The first thing we need, before we read the idea: how big is it? Pointing at a size spreads its
 * screens out behind the phone (Fan.tsx); on a phone each row has the same as a small picture.
 */
export function SizeCard({ arrives }: { arrives: boolean }) {
  const send = useSend();
  const { narrow } = usePage();
  const [picked, setPicked] = useState<SizeId | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const root = useRef<HTMLElement>(null);
  const leaving = useRef(0);
  useColumn(root, "size", arrives);
  useAnswerKeys(root, picked === null, { answered: false, onNext: () => {} });

  // between two rows the pointer is over neither for a moment: the screens wait before they come back
  const point = (size: SizeId | null) => {
    window.clearTimeout(leaving.current);
    if (size) asking.set({ size });
    else leaving.current = window.setTimeout(() => asking.set({ size: null }), 140);
  };
  useEffect(
    () => () => {
      window.clearTimeout(leaving.current);
      asking.set({ size: null });
    },
    [],
  );

  const choose = async (size: SizeId) => {
    setPicked(size);
    setProblem(null);
    const result = await send({ type: "choose_size", size });
    if (result.ok) return;
    setPicked(null);
    setProblem(result.text);
  };

  return (
    <CardShell root={root} label="How big is your app?" problem={problem}>
      <div data-scroll="" className="scrollbar-soft min-h-0 overflow-y-auto data-[more]:fade-bottom">
        <div className="px-5 pt-5 pb-4">
          <h2 className="t-question">How big is your app?</h2>
          <p className="t-small mt-1 text-ink-soft">
            It decides how much we ask. You can still add or drop things later.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {IDS.map((id) => {
              const s = SIZES[id];
              return (
                <button
                  key={id}
                  type="button"
                  data-answer=""
                  aria-pressed={picked === id}
                  disabled={picked !== null && picked !== id}
                  onClick={() => void choose(id)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && point(id)}
                  onPointerLeave={() => point(null)}
                  onFocus={() => point(id)}
                  onBlur={() => point(null)}
                  className="group/row row-card flex items-center gap-3.5 py-2.5 pr-4 pl-3 text-left disabled:opacity-50"
                >
                  <SizePicture size={id} />
                  <span className="min-w-0 flex-1">
                    <span className="t-label block">{s.label}</span>
                    <span className="t-small block text-ink-soft">{narrow ? s.screens : s.for}</span>
                  </span>
                  <span className="t-small shrink-0 text-right text-ink-faint">
                    {!narrow && <span className="block text-ink-soft">{s.screens}</span>}
                    <span className="block">{s.questions}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </CardShell>
  );
}

const FRAME = { w: 60, h: 44 };
const PHONE = { w: 14, h: 30 };

/** The same in small: a phone with its screens behind it. */
function SizePicture({ size, className }: { size: SizeId; className?: string }) {
  const places = fanOut(SCREENS[size], FRAME, PHONE);
  return (
    <svg
      viewBox={`${-FRAME.w / 2} ${-FRAME.h / 2} ${FRAME.w} ${FRAME.h}`}
      width={FRAME.w}
      height={FRAME.h}
      aria-hidden="true"
      className={cn("shrink-0", className)}
    >
      {[...places].reverse().map((p, i) => (
        <rect
          key={i}
          x={-52 * p.scale}
          y={-112 * p.scale}
          width={104 * p.scale}
          height={224 * p.scale}
          rx={13 * p.scale}
          transform={`translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.turn.toFixed(1)})`}
          fill="var(--tone-wash)"
          stroke="var(--paper-row)"
          strokeWidth="0.7"
        />
      ))}
      <rect
        x={-PHONE.w / 2}
        y={-PHONE.h / 2}
        width={PHONE.w}
        height={PHONE.h}
        rx="3.4"
        fill="var(--tone-fill)"
        stroke="var(--paper-row)"
        strokeWidth="1"
      />
    </svg>
  );
}
