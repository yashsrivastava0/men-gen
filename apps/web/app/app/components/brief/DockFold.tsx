import { ChevronUp } from "lucide-react";
import type { ReactNode } from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";

/** On a phone: what there is to decide opens right above the button that goes on, over the page it is about. */
export const DockFold = ({
  title,
  open,
  onOpen,
  children,
}: {
  title: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) => (
  <div className="flex min-h-0 flex-col">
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
    <Fold open={open}>
      <div className="scrollbar-soft max-h-[46dvh] overflow-y-auto overscroll-contain px-5 pb-3">
        {children}
      </div>
    </Fold>
  </div>
);
