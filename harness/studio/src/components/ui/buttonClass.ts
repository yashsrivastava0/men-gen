import { cn } from "../../lib/cn.ts";

/**
 * The site's buttons. One `go` (coral) on a screen at most: the next thing to do. `approve` is the same
 * action in a deeper red, for an approval. `tone` takes the project's own colour, `paper` is outlined,
 * `quiet` has no edge.
 */
const LOOK = {
  go: "btn-coral",
  approve: "btn-coral btn-approve",
  tone: "bg-tone font-[660] text-on-tone hover:brightness-[1.07]",
  paper: "border border-line-strong bg-row font-[600] text-ink hover:bg-hover",
  quiet: "font-[600] text-ink-soft hover:bg-hover hover:text-ink",
  danger: "border border-line-strong bg-row font-[600] text-bad-ink hover:bg-bad-tint",
} as const;

const SIZE = {
  sm: "h-9 gap-1.5 px-3.5 text-[13px]",
  md: "h-11 gap-2 px-5 text-[15px]",
  lg: "h-12 gap-2 px-6 text-[15px]",
} as const;

export type ButtonLook = keyof typeof LOOK;
export type ButtonSize = keyof typeof SIZE;

/** The same look for a link: `<Link className={buttonClass("go")}>`. */
export const buttonClass = (look: ButtonLook = "paper", size: ButtonSize = "md", className?: string) =>
  cn(
    "relative inline-flex shrink-0 items-center justify-center rounded-full tracking-[-0.01em] whitespace-nowrap select-none",
    "transition-[transform,filter,background-color,color,opacity] duration-200 ease-glide active:scale-[0.98]",
    "focus-visible:rounded-full disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100",
    LOOK[look],
    SIZE[size],
    className,
  );
