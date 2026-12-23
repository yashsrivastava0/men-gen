import type { ReactNode, Ref } from "react";
import { cn } from "~/lib/cn";

/**
 * A part of the page that scrolls by itself. It has a name and can take the focus, so the arrow keys and
 * a screen reader reach everything in it, also when there is nothing to press inside.
 */
export const Scroll = ({
  label,
  ref,
  className,
  children,
}: {
  label: string;
  ref?: Ref<HTMLElement>;
  className?: string;
  children: ReactNode;
}) => (
  <section
    ref={ref}
    aria-label={label}
    data-scroll=""
    // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrolling area must be reachable by keyboard
    tabIndex={0}
    className={cn(
      "scrollbar-soft overflow-y-auto overscroll-contain focus-visible:outline-offset-[-3px]",
      // in a very low window the page scrolls too, and has to go on where this one ends
      "[@media(max-height:499.98px)]:overscroll-auto",
      className,
    )}
  >
    {children}
  </section>
);
