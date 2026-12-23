import type { CSSProperties, ReactNode } from "react";
import { cn } from "~/lib/cn";

/**
 * The restaurant app on the homepage phone, as in ChatGPT's V3 (#layout in Source/work/shell.html
 * and style.css): the table number, the pasta photograph, the order and the pay button. V3's sizes
 * are pixels on a 306 px screen; here they are container units of the phone (1cqw is 1 % of its
 * width), so the screen keeps V3's proportions at any size. The app keeps its own light palette
 * by day and at night ("the restaurant stays light").
 */
const GREEN = "#104931";

export function DinnerScreen({
  table = "Table 12",
  onDishes,
  onPay,
}: {
  table?: string;
  /** With these it is a screen to use, and leaves room for the app's own tabs. */
  onDishes?: () => void;
  onPay?: () => void;
}) {
  return (
    <>
      {/* V3's warm paper, under the status bar too */}
      <div className="absolute inset-x-0 -top-[12.6cqw] bottom-0 bg-[#fffdf8]" aria-hidden="true" />
      <div
        className={cn(
          "relative flex h-full flex-col justify-between gap-[5.2cqw] px-[5.5cqw] pt-[5.2cqw] text-[#152d25]",
          onPay ? "pb-[25cqw]" : "pb-[10.7cqw]",
        )}
      >
        <p
          className="text-center text-[12cqw] leading-[16cqw] font-[680] tracking-[-0.52cqw]"
          style={{ color: GREEN }}
        >
          {table}
        </p>
        <div className="min-h-0 flex-1 overflow-hidden rounded-[8cqw] bg-[#ead6ba]">
          <img
            src="/meadow/dinner.webp"
            alt="Pappardelle with roasted tomatoes and basil"
            width={1448}
            height={1086}
            className="block h-full w-full object-cover"
            decoding="async"
            loading="eager"
            fetchPriority="low"
          />
        </div>
        <Part
          onTap={onDishes}
          className="flex h-[20.9cqw] shrink-0 items-center gap-[3.4cqw] rounded-[7.1cqw] bg-[#f2f0e9] px-[4.9cqw] text-[7.06cqw] font-[620] tracking-[-0.2cqw]"
        >
          <svg viewBox="0 0 24 24" className="h-[8cqw] w-[8cqw]" style={{ color: GREEN }} {...STROKE}>
            <path d="M2 18h20M4 15a8 8 0 1 1 16 0H4Zm8-8V4m-1 0h2" />
          </svg>
          <span>2 dishes</span>
          <svg viewBox="0 0 24 24" className="ml-auto h-[6.4cqw] w-[6.4cqw]" {...STROKE}>
            <path d="m9 6 6 6-6 6" />
          </svg>
        </Part>
        <Part
          onTap={onPay}
          className="grid h-[21.5cqw] shrink-0 place-items-center rounded-[12.3cqw] text-[7.7cqw] font-[620] tracking-[-0.26cqw] text-white"
          style={{ background: GREEN }}
        >
          Pay bill
        </Part>
      </div>
      {/* V3's warm sheen across the screen */}
      <div
        className="pointer-events-none absolute inset-x-0 -top-[12.6cqw] bottom-0 z-[2]"
        style={{ background: "linear-gradient(115deg, #fadfa92c, transparent 35%)" }}
        aria-hidden="true"
      />
    </>
  );
}

function Part({
  onTap,
  ...rest
}: {
  onTap?: () => void;
  className: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  if (!onTap) return <div {...rest} />;
  return (
    <button type="button" onClick={onTap} {...rest} className={cn(rest.className, "phone-press text-left")} />
  );
}

const STROKE = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;
