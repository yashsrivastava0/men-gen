import { motion, useIsPresent } from "motion/react";
import type { ReactNode, Ref, RefObject } from "react";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { EASE } from "~/lib/motion";
import { DENSITY } from "./rows";
import { asking, lift } from "./store";

/**
 * A card at the bottom of the left column: what glides to its place, and under it the buttons, which
 * stay where they are (column.ts gives it its height).
 */
export function CardShell({
  root,
  label = "Question",
  children,
  problem,
  footer,
}: {
  root: RefObject<HTMLElement | null>;
  label?: string;
  children: ReactNode;
  problem?: string | null;
  footer?: ReactNode;
}) {
  return (
    <section
      ref={root}
      aria-label={label}
      className={cn(
        DENSITY,
        "relative z-10 flex shrink-0 flex-col",
        "data-[over]:paper data-[over]:fixed data-[over]:inset-x-0 data-[over]:z-40 data-[over]:rounded-t-[20px]",
      )}
    >
      {/* cut off below, where the buttons are, but not above: there it may still be on its way */}
      <div className="flex min-h-0 flex-col [clip-path:inset(-100dvh_0_0_0)]">
        <motion.div
          style={{ y: lift }}
          className="paper flex min-h-0 flex-col rounded-t-[20px] shadow-[0_-1px_0_var(--paper-line),0_-18px_40px_-30px_rgb(4_36_62/0.45)]"
        >
          {children}
        </motion.div>
      </div>
      {problem && (
        <p role="alert" className="t-small px-5 pb-2 text-bad-ink">
          {problem}
        </p>
      )}
      {footer && (
        <div className="flex items-center gap-2 px-5 pt-1 pb-4 group-data-[low]/q:pb-2">{footer}</div>
      )}
    </section>
  );
}

const TURN = {
  from: (way: number) => ({ opacity: 0, x: 22 * way }),
  here: { opacity: 1, x: 0, transition: { duration: 0.24, ease: EASE.glide } },
  gone: (way: number) => ({ opacity: 0, x: -14 * way, transition: { duration: 0.1, ease: EASE.soft } }),
};

/**
 * One question in a card. It leaves to the side it came from while the next one arrives; on its way out
 * it can no longer be used or read, so nothing ever waits for it.
 */
export function Turning({
  way,
  children,
  ref,
}: {
  /** 1: on to the next question, -1: back. */
  way: number;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const here = useIsPresent();
  return (
    <motion.div
      ref={ref}
      custom={way}
      variants={TURN}
      initial="from"
      animate="here"
      exit="gone"
      inert={!here}
      aria-hidden={!here || undefined}
      className="px-5 pt-0.5 pb-3"
    >
      {children}
    </motion.div>
  );
}

/** The question as one line, while the conversation or the whole group has the room. */
export const Aside = ({
  root,
  count,
  line,
  back,
}: {
  root: RefObject<HTMLElement | null>;
  count: string;
  line: string;
  back: string;
}) => (
  <CardShell root={root}>
    <div data-scroll="">
      <div className="flex items-center gap-3 px-5 py-3.5">
        <div className="min-w-0 flex-1">
          <p className="t-small tabular text-ink-faint">{count}</p>
          <p className="t-label truncate">{line}</p>
        </div>
        <Button size="sm" look="tone" onClick={asking.back}>
          {back}
        </Button>
      </div>
    </div>
  </CardShell>
);

/** The key that does the same, for people with a keyboard. */
export const EnterHint = () => (
  <span aria-hidden="true" className="hidden text-[13px] leading-none opacity-75 pointer-fine:inline">
    ↵
  </span>
);
