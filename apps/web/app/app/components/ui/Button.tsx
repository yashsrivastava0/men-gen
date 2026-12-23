import type { ComponentProps, ReactElement, ReactNode } from "react";
import { cn } from "~/lib/cn";
import { type ButtonLook, type ButtonSize, buttonClass } from "./buttonClass";
import { Tip } from "./Tip";

export { type ButtonLook, type ButtonSize, buttonClass } from "./buttonClass";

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
