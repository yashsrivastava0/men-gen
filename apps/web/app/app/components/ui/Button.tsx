import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "~/lib/cn";
import { Tip } from "./Tip";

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

export interface ButtonProps extends ComponentProps<"button"> {
  look?: ButtonLook;
  size?: ButtonSize;
  /** The action is under way: the button keeps its size, says what is happening and takes no more clicks. */
  busy?: boolean;
}

export function Button({ look, size, busy, className, children, onClick, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? (e) => e.preventDefault() : onClick}
      className={buttonClass(look, size, cn(busy && "cursor-progress", className))}
      {...rest}
    >
      {busy && <Busy />}
      {children}
    </button>
  );
}

/** A small turning ring, for inside a button only. */
export const Busy = ({ className }: { className?: string }) => (
  <span
    aria-hidden="true"
    className={cn(
      "h-[1em] w-[1em] animate-spin rounded-full border-2 border-current border-r-transparent opacity-80",
      className,
    )}
  />
);

/** A button that is only an icon. Its name is always there: for screen readers and as a tooltip. */
export function IconButton({
  label,
  keys,
  size = 36,
  tip = true,
  className,
  children,
  ...rest
}: Omit<ComponentProps<"button">, "aria-label"> & {
  label: string;
  /** The keyboard shortcut, shown in the tooltip. */
  keys?: string;
  size?: 28 | 32 | 36 | 44;
  tip?: boolean;
  children?: ReactNode;
}): ReactElement {
  const button = (
    <button
      type="button"
      aria-label={label}
      style={{ width: size, height: size }}
      className={cn(
        "relative grid shrink-0 place-items-center rounded-full text-ink-soft transition-[background-color,color,transform] duration-200",
        "hover:bg-hover hover:text-ink focus-visible:rounded-full active:scale-95 disabled:opacity-45",
        // small icons still take a comfortable tap
        size < 44 && "after:absolute after:inset-[-4px] after:content-['']",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
  return tip ? (
    <Tip text={label} keys={keys}>
      {button}
    </Tip>
  ) : (
    button
  );
}
