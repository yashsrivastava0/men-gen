import { Popover } from "@base-ui/react/popover";
import { Tooltip } from "@base-ui/react/tooltip";
import type { ReactElement, ReactNode } from "react";
import { cn } from "~/lib/cn";

/** One provider per page: after the first tooltip, the next ones show at once. */
export const TipProvider = ({ children }: { children: ReactNode }) => (
  <Tooltip.Provider delay={450} closeDelay={80} timeout={400}>
    {children}
  </Tooltip.Provider>
);

type Side = "top" | "bottom" | "left" | "right";

/**
 * A few words about a control, on hover and on keyboard focus. It repeats or shortens what the control
 * already says to a screen reader, so nothing is only in a tooltip.
 */
export function Tip({
  text,
  keys,
  side = "top",
  children,
}: {
  text: ReactNode;
  keys?: string;
  side?: Side;
  children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} sideOffset={8} className="z-[80]">
          <Tooltip.Popup className="flex max-w-64 items-center gap-2 rounded-[10px] bg-[var(--toast-bg)] px-2.5 py-1.5 text-[13px] leading-[1.35] font-[540] text-[var(--toast-ink)] shadow-[0_8px_24px_-10px_rgb(3_20_34/0.6)] transition-[opacity,transform] duration-150 data-[ending-style]:opacity-0 data-[instant]:transition-none data-[starting-style]:translate-y-0.5 data-[starting-style]:opacity-0">
            {text}
            {keys && <Kbd className="border-current/30 text-current">{keys}</Kbd>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** A key of the keyboard. */
export const Kbd = ({ children, className }: { children: ReactNode; className?: string }) => (
  <kbd
    className={cn(
      "tabular inline-grid h-5 min-w-5 place-items-center rounded-[6px] border border-line-strong px-1 font-sans text-[11px] leading-none font-[620] text-ink-faint",
      className,
    )}
  >
    {children}
  </kbd>
);

/** A small paper that opens at a control: details, a source, a choice. */
export function Pop({
  trigger,
  title,
  children,
  side = "bottom",
  align = "start",
  open,
  onOpenChange,
  className,
}: {
  trigger: ReactElement;
  /** Its name; shown as a heading unless it starts with "(" (then only screen readers hear it). */
  title: string;
  children: ReactNode;
  side?: Side;
  align?: "start" | "center" | "end";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}) {
  const hidden = title.startsWith("(");
  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger render={trigger} />
      <Popover.Portal>
        <Popover.Positioner side={side} align={align} sideOffset={8} className="z-[70]">
          <Popover.Popup className={cn(POPUP, "w-[min(340px,calc(100vw-24px))] p-4", className)}>
            <Popover.Title className={hidden ? "sr-only" : "t-label mb-1.5"}>
              {hidden ? title.slice(1, -1) : title}
            </Popover.Title>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** What pop-ups and menus on paper have in common. */
export const POPUP =
  "paper origin-[var(--transform-origin)] rounded-[16px] shadow-[var(--paper-lift)] outline-none transition-[transform,opacity] duration-200 ease-glide data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0";

export const MENU_ITEM =
  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-[10px] px-3 text-[15px] font-[540] text-ink outline-none select-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-hover";
