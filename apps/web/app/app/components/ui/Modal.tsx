import { Dialog } from "@base-ui/react/dialog";
import { Drawer } from "@base-ui/react/drawer";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "~/lib/cn";
import { IconButton } from "./Button";

const BACKDROP =
  "fixed inset-0 z-50 bg-[var(--dialog-scrim)] transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  /** The title is there for screen readers only (the content shows its own heading). */
  quietTitle?: boolean;
  children: ReactNode;
  /** Stays in place under the scrolling part. */
  footer?: ReactNode;
  className?: string;
}

/** A dialog on paper, in the middle of the window. For a decision that needs all attention. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  quietTitle,
  children,
  footer,
  className,
}: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={BACKDROP} />
        <Dialog.Popup
          className={cn(
            "paper sheet fixed top-1/2 left-1/2 z-50 flex max-h-[min(86dvh,760px)] w-[min(520px,calc(100vw-24px))] -translate-x-1/2 -translate-y-1/2 flex-col outline-none",
            "transition-[transform,opacity] duration-250 ease-glide data-[ending-style]:scale-[0.97] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0",
            className,
          )}
        >
          <div className="flex items-start gap-3 px-6 pt-5 pb-3">
            <div className="min-w-0 flex-1">
              <Dialog.Title className={quietTitle ? "sr-only" : "t-head"}>{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="t-body mt-1 text-ink-soft">{description}</Dialog.Description>
              )}
            </div>
            <Dialog.Close render={<IconButton label="Close" tip={false} className="-mt-1 -mr-2" />}>
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto px-6 pb-6">{children}</div>
          {footer && <div className="border-t border-line px-6 py-4">{footer}</div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * A sheet that comes from an edge: from the bottom on a phone (swipe it down to close), from the side on
 * wider windows. For things that belong to the page but have no room on it.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  quietTitle,
  children,
  footer,
  className,
  side = "bottom",
  finalFocus = true,
}: Props & {
  side?: "bottom" | "right";
  /** Where the focus goes when it closes; left out: to what had it before. */
  finalFocus?: NonNullable<Drawer.Popup.Props["finalFocus"]>;
}) {
  const bottom = side === "bottom";
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange} swipeDirection={bottom ? "down" : "right"}>
      <Drawer.Portal>
        <Drawer.Backdrop className={BACKDROP} />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end justify-end">
          <Drawer.Popup
            finalFocus={finalFocus}
            className={cn(
              "paper flex flex-col shadow-[var(--paper-shadow)] outline-none transition-transform duration-[420ms] ease-glide data-[swiping]:transition-none data-[swiping]:select-none",
              bottom
                ? "-mb-12 max-h-[calc(88dvh+3rem)] w-full rounded-t-[24px] pb-12 [transform:translateY(var(--drawer-swipe-movement-y))] data-[ending-style]:[transform:translateY(100%)] data-[starting-style]:[transform:translateY(100%)]"
                : "h-dvh w-[min(440px,100vw)] [transform:translateX(var(--drawer-swipe-movement-x))] data-[ending-style]:[transform:translateX(100%)] data-[starting-style]:[transform:translateX(100%)]",
              className,
            )}
          >
            {bottom && (
              <span
                aria-hidden="true"
                className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-line-strong"
              />
            )}
            <div className="flex items-start gap-3 px-5 pt-3 pb-2">
              <div className="min-w-0 flex-1 pt-1">
                <Drawer.Title className={quietTitle ? "sr-only" : "t-lead"}>{title}</Drawer.Title>
                {description && (
                  <Drawer.Description className="t-small text-ink-soft">{description}</Drawer.Description>
                )}
              </div>
              <Drawer.Close render={<IconButton label="Close" tip={false} className="-mr-2" />}>
                <X className="h-5 w-5" />
              </Drawer.Close>
            </div>
            <Drawer.Content className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6">
              {children}
            </Drawer.Content>
            {footer && (
              <div className="border-t border-line px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
