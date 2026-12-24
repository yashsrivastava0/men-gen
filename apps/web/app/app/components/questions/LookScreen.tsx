import { cn } from "~/lib/cn";
import { drawLook, HEIGHT, swatches, WIDTH } from "~/lib/lookDraw";
import type { Drawn, Palette, ScreenSketch } from "~/session/types";

/** The person's main screen in a look. A picture: the label beside it says what it shows. */
export function LookScreen({
  sketch,
  drawn,
  label,
  className,
}: {
  sketch: ScreenSketch;
  drawn?: Drawn;
  /** Said to a screen reader; "" = the words around it say it. */
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
      className={cn("block select-none overflow-clip rounded-[10%/5.5%] ring-1 ring-black/10", className)}
    >
      {drawLook(sketch, drawn).map((s, i) =>
        s.k === "rect" ? (
          <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} fill={s.fill} />
        ) : s.k === "circle" ? (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.fill} />
        ) : s.k === "line" ? (
          <line
            key={i}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke={s.stroke}
            strokeWidth={s.width}
            strokeLinecap="round"
          />
        ) : (
          <text
            key={i}
            x={s.x}
            y={s.y}
            fontSize={s.size}
            fill={s.fill}
            fontWeight={s.bold ? 650 : 450}
            textAnchor={s.middle ? "middle" : "start"}
          >
            {s.text}
          </text>
        ),
      )}
    </svg>
  );
}

export function Swatches({ palette }: { palette: Palette }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {swatches(palette).map((c, i) => (
        <span
          key={i}
          className="h-3 w-3 rounded-full ring-1 ring-line-strong"
          style={{ backgroundColor: c }}
        />
      ))}
    </span>
  );
}
