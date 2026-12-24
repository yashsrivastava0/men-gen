import type { CSSProperties, ReactNode } from "react";
import { cn } from "~/lib/cn";
import type { MainSketch } from "~/session/types";
import type { Drawn } from "./drawing";

/*
 * The person's own main screen, small, in one look. Plain boxes and their own words; every size is a part of
 * the picture's width, so it stays itself at any size. A picture, not something to use.
 */

const FONTS: Record<Drawn["style"]["letters"], CSSProperties> = {
  plain: { fontFamily: "var(--font-sans, system-ui, sans-serif)" },
  friendly: { fontFamily: "ui-rounded, 'SF Pro Rounded', 'Varela Round', Verdana, sans-serif" },
  classic: { fontFamily: "Georgia, 'Times New Roman', serif" },
  strong: {
    fontFamily: "var(--font-sans, system-ui, sans-serif)",
    fontWeight: 700,
    letterSpacing: "-0.01em",
  },
};
const CORNER = ["0.12em", "0.8em", "1.6em"] as const;
const ROOM = { calm: "1em", balanced: "0.7em", full: "0.4em" } as const;
const MANY = { calm: 2, balanced: 3, full: 4 } as const;

interface Item {
  title: string;
  line?: string;
  badge?: string;
}

interface Kit {
  items: Item[];
  /** How many of them the look has room for. */
  many: number;
  gap: string;
  card: CSSProperties;
  c: Drawn["palette"];
}

const Words = ({ item, c }: { item: Item; c: Kit["c"] }) => (
  <span className="block min-w-0">
    <span className="block truncate font-[700]">{item.title || " "}</span>
    {item.line && (
      <span className="block truncate text-[0.85em]" style={{ color: c.quiet_text }}>
        {item.line}
      </span>
    )}
  </span>
);

const Badge = ({ text, c }: { text?: string; c: Kit["c"] }) =>
  text ? (
    <span
      className="shrink-0 rounded-full px-[0.5em] py-[0.15em] text-[0.78em] font-[700] whitespace-nowrap"
      style={{ background: c.second, color: c.text_on_second }}
    >
      {text}
    </span>
  ) : null;

/** A picture that is not there yet: a plain block with a shape in it. */
const Picture = ({ c, className, style }: { c: Kit["c"]; className?: string; style?: CSSProperties }) => (
  <span className={cn("block overflow-hidden", className)} style={{ background: c.second, ...style }}>
    <svg
      viewBox="0 0 40 24"
      preserveAspectRatio="xMidYMax slice"
      className="h-full w-full"
      aria-hidden="true"
    >
      <path d="M0 24 13 9l8 9 6-6 13 12Z" fill={c.text_on_second} opacity="0.28" />
      <circle cx="31" cy="6" r="2.6" fill={c.text_on_second} opacity="0.4" />
    </svg>
  </span>
);

const LAYOUTS: Record<Drawn["layout"], (kit: Kit) => ReactNode> = {
  one_large: ({ items, card, c }) => (
    <div className="flex h-full flex-col overflow-hidden" style={card}>
      <Picture c={c} className="min-h-0 flex-1" />
      <div className="flex items-end gap-[0.5em] p-[0.8em] text-[1.15em]">
        <span className="min-w-0 flex-1">
          <Words item={items[0] ?? { title: "" }} c={c} />
        </span>
        <Badge text={items[0]?.badge} c={c} />
      </div>
    </div>
  ),
  list: ({ items, many, gap, card, c }) => (
    <div className="flex flex-col" style={{ gap }}>
      {items.slice(0, many + 1).map((item, i) => (
        <div key={i} className="flex items-center gap-[0.6em] p-[0.55em]" style={card}>
          <Picture
            c={c}
            className="h-[2.2em] w-[2.2em] shrink-0"
            style={{ borderRadius: card.borderRadius }}
          />
          <span className="min-w-0 flex-1">
            <Words item={item} c={c} />
          </span>
          <Badge text={item.badge} c={c} />
        </div>
      ))}
    </div>
  ),
  cards: ({ items, many, gap, card, c }) => (
    <div className="flex flex-col" style={{ gap }}>
      {items.slice(0, many - 1 || 1).map((item, i) => (
        <div key={i} className="shrink-0 overflow-hidden" style={card}>
          <Picture c={c} className="h-[4.4em] w-full" />
          <div className="flex items-center gap-[0.5em] p-[0.6em]">
            <span className="min-w-0 flex-1">
              <Words item={item} c={c} />
            </span>
            <Badge text={item.badge} c={c} />
          </div>
        </div>
      ))}
    </div>
  ),
  grid: ({ items, many, gap, card, c }) => (
    <div className="grid grid-cols-2 content-start" style={{ gap }}>
      {items.slice(0, many >= 3 ? 6 : 4).map((item, i) => (
        <div key={i} className="min-w-0 overflow-hidden" style={card}>
          <Picture c={c} className="h-[3.6em] w-full" />
          <div className="p-[0.45em]">
            <Words item={item} c={c} />
          </div>
        </div>
      ))}
    </div>
  ),
  map: ({ items, card, c }) => (
    <div className="relative h-full overflow-hidden" style={card}>
      <svg
        viewBox="0 0 100 130"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-hidden="true"
      >
        <path
          d="M-5 34 105 20M-5 82 105 96M28 -5 40 135M74 -5 66 135"
          stroke={c.quiet_text}
          strokeWidth="3"
          opacity="0.25"
          fill="none"
        />
        {[
          [30, 30],
          [68, 52],
          [46, 80],
        ].map(([x, y]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <path d="M0 9C-6 1-8-2-8-6a8 8 0 1 1 16 0c0 4-2 7-8 15Z" fill={c.main} />
            <circle cy="-6" r="2.8" fill={c.text_on_main} />
          </g>
        ))}
      </svg>
      <div
        className="absolute inset-x-[0.5em] bottom-[0.5em] flex items-center gap-[0.5em] p-[0.6em] shadow-md"
        style={card}
      >
        <span className="min-w-0 flex-1">
          <Words item={items[0] ?? { title: "" }} c={c} />
        </span>
        <Badge text={items[0]?.badge} c={c} />
      </div>
    </div>
  ),
  calendar: ({ items, many, gap, card, c }) => (
    <div className="flex flex-col" style={{ gap }}>
      <div className="grid grid-cols-7 gap-[0.2em] p-[0.5em]" style={card}>
        {Array.from({ length: 28 }, (_, i) => {
          const picked = i === 9;
          const marked = [3, 12, 17, 23].includes(i);
          return (
            <span
              key={i}
              className="grid aspect-square place-items-center text-[0.75em] leading-none"
              style={{
                borderRadius: "999px",
                background: picked ? c.main : marked ? c.second : "transparent",
                color: picked ? c.text_on_main : marked ? c.text_on_second : c.text,
              }}
            >
              {i + 1}
            </span>
          );
        })}
      </div>
      {items.slice(0, many - 1 || 1).map((item, i) => (
        <div key={i} className="flex items-center gap-[0.5em] p-[0.55em]" style={card}>
          <span className="w-[0.3em] self-stretch rounded-full" style={{ background: c.main }} />
          <span className="min-w-0 flex-1">
            <Words item={item} c={c} />
          </span>
          <Badge text={item.badge} c={c} />
        </div>
      ))}
    </div>
  ),
  timeline: ({ items, many, gap, card, c }) => (
    <ol className="flex flex-col" style={{ gap }}>
      {items.slice(0, many + 1).map((item, i) => (
        <li key={i} className="flex gap-[0.5em]">
          <span className="flex w-[0.8em] shrink-0 flex-col items-center">
            <span className="mt-[0.7em] h-[0.8em] w-[0.8em] rounded-full" style={{ background: c.main }} />
            <span className="w-[0.14em] flex-1" style={{ background: c.quiet_text, opacity: 0.4 }} />
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-[0.4em] p-[0.55em]" style={card}>
            <span className="min-w-0 flex-1">
              <Words item={item} c={c} />
            </span>
            <Badge text={item.badge} c={c} />
          </span>
        </li>
      ))}
    </ol>
  ),
  board: ({ items, card, c }) => (
    <div className="grid h-full grid-cols-3 gap-[0.3em]">
      {[0, 1, 2].map((column) => (
        <div key={column} className="flex min-w-0 flex-col gap-[0.3em]">
          <span
            className="h-[0.45em] rounded-full"
            style={{ background: column === 0 ? c.main : column === 1 ? c.second : c.quiet_text }}
          />
          {items
            .filter((_, i) => i % 3 === column)
            .slice(0, 3)
            .map((item, i) => (
              <div key={i} className="min-w-0 p-[0.35em] text-[0.82em]" style={card}>
                <span className="line-clamp-3 font-[700] break-words">{item.title || " "}</span>
                {item.badge && <Badge text={item.badge} c={c} />}
              </div>
            ))}
        </div>
      ))}
    </div>
  ),
  chart: ({ items, many, gap, card, c }) => (
    <div className="flex flex-col" style={{ gap }}>
      <div className="p-[0.7em]" style={card}>
        <Words item={items[0] ?? { title: "" }} c={c} />
        <div className="mt-[0.6em] flex h-[6em] items-end gap-[0.35em]">
          {[0.45, 0.62, 0.38, 0.8, 0.55, 0.92].map((v, i) => (
            <span
              key={i}
              className="flex-1"
              style={{
                height: `${v * 100}%`,
                background: i === 5 ? c.main : c.second,
                borderRadius: card.borderRadius === CORNER[0] ? 0 : "0.3em 0.3em 0 0",
              }}
            />
          ))}
        </div>
      </div>
      {items.slice(1, many).map((item, i) => (
        <div key={i} className="flex items-center gap-[0.5em] p-[0.55em]" style={card}>
          <span className="min-w-0 flex-1">
            <Words item={item} c={c} />
          </span>
          <Badge text={item.badge} c={c} />
        </div>
      ))}
    </div>
  ),
  form: ({ items, many, gap, card, c }) => (
    <div className="flex flex-col" style={{ gap }}>
      {items.slice(0, many + 1).map((item, i) => (
        <div key={i}>
          <span className="block truncate text-[0.82em] font-[700]" style={{ color: c.quiet_text }}>
            {item.title || " "}
          </span>
          <span
            className="mt-[0.2em] block truncate px-[0.6em] py-[0.5em]"
            style={{ ...card, border: `1px solid ${c.quiet_text}55` }}
          >
            {item.line || " "}
          </span>
        </div>
      ))}
    </div>
  ),
};

const EMPTY: Item[] = [{ title: "" }, { title: "" }, { title: "" }];

export function MainScreen({
  sketch,
  look,
  className,
}: {
  sketch: MainSketch;
  look: Drawn;
  className?: string;
}) {
  const { style, palette: c, layout } = look;
  const radius = CORNER[style.round];
  const kit: Kit = {
    items: sketch.items.length > 0 ? sketch.items : EMPTY,
    many: MANY[style.density],
    gap: ROOM[style.density],
    card: { background: c.card, borderRadius: radius },
    c,
  };
  const places = sketch.places.slice(0, 4);
  return (
    <span
      aria-hidden="true"
      data-layout={layout}
      className={cn("block aspect-[3/4] w-full overflow-hidden text-left", className)}
      style={{ containerType: "inline-size" }}
    >
      <span
        className="flex h-full flex-col leading-[1.25]"
        style={{ ...FONTS[style.letters], background: c.ground, color: c.text, fontSize: "6cqw" }}
      >
        <span
          className={cn(
            "block shrink-0 truncate px-[0.7em] pt-[0.7em] pb-[0.5em] text-[1.3em] font-[800]",
            style.letters === "strong" && "uppercase",
          )}
        >
          {sketch.title || " "}
        </span>
        <span className="block min-h-0 flex-1 overflow-hidden px-[0.7em]">{LAYOUTS[layout](kit)}</span>
        {sketch.mainAction && (
          <span
            className="mx-[0.7em] my-[0.5em] block shrink-0 truncate px-[0.8em] py-[0.55em] text-center font-[700]"
            style={{
              background: c.main,
              color: c.text_on_main,
              borderRadius: style.round === 2 ? "99px" : radius,
            }}
          >
            {sketch.mainAction}
          </span>
        )}
        {places.length > 0 && (
          <span
            className="flex shrink-0 justify-around gap-[0.3em] px-[0.4em] py-[0.45em] text-[0.72em]"
            style={{ background: c.card }}
          >
            {places.map((place, i) => (
              <span
                key={place}
                className="min-w-0 truncate font-[700]"
                style={{ color: i === 0 ? c.main : c.quiet_text }}
              >
                <span
                  className="mx-auto mb-[0.2em] block h-[0.9em] w-[0.9em]"
                  style={{ background: "currentColor", borderRadius: style.round === 0 ? 0 : "999px" }}
                />
                {place}
              </span>
            ))}
          </span>
        )}
      </span>
    </span>
  );
}
