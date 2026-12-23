import { ChevronUp } from "lucide-react";
import type { ReactNode } from "react";
import { Fold } from "~/components/ui/bits";
import { Sheet } from "~/components/ui/Modal";
import { cn } from "~/lib/cn";
import { useMedia } from "~/lib/media";

/**
 * The dock of a phone: what there is to decide opens right above the button that goes on, over the page
 * it is about. On a very low window (a laptop at 200 %) both share one line and the list opens as a
 * sheet, so that there is still something to read above them.
 */
export function NarrowDock({
  title,
  list,
  open,
  onOpen,
  children,
}: {
  /** What there is to decide, in a few words; null when there is nothing. */
  title: string | null;
  list: ReactNode;
  open: boolean;
  onOpen: (open: boolean) => void;
  /** The button that goes on. */
  children: ReactNode;
}) {
  const low = useMedia("(max-height: 520px)");
  if (title === null) return children;
  const trigger = (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => onOpen(!open)}
      className="t-label flex min-h-12 items-center gap-2 rounded-t-[24px] px-5 text-left"
    >
      <span className="flex-1">{title}</span>
      <ChevronUp
        aria-hidden="true"
        className={cn("h-5 w-5 text-ink-faint transition-transform duration-200", open && "rotate-180")}
      />
    </button>
  );
  if (low)
    return (
      <div className="dock-low">
        {trigger}
        {children}
        <Sheet open={open} onOpenChange={onOpen} title={title}>
          {list}
        </Sheet>
      </div>
    );
  return (
    <>
      <div className="flex min-h-0 flex-col">
        {trigger}
        <Fold open={open}>
          <div className="scrollbar-soft max-h-[46dvh] [@media(max-height:499.98px)]:max-h-none overflow-y-auto overscroll-contain px-5 pb-3">
            {list}
          </div>
        </Fold>
      </div>
      {children}
    </>
  );
}
