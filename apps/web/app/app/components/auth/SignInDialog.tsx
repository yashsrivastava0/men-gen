import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { SignInPanel } from "./SignInPanel";
import { safeNext } from "./signin";

export interface SignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where to go after signing in (default: the projects page). Kept inside the site. */
  next?: string;
}

/**
 * The example sign-in over the current page (for the homepage: the typed idea stays on screen
 * behind it). Same panel as /sign-in; Escape, the close button or a click outside closes it.
 */
export function SignInDialog({ open, onOpenChange, next }: SignInDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => onOpenChange(value)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[var(--color-navy)]/25 backdrop-blur-[3px] transition-opacity duration-300 ease-[var(--ease-glide)] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 py-[max(24px,6vh)] sm:items-center">
          <Dialog.Popup className="relative w-full max-w-[440px] transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] data-[ending-style]:translate-y-2 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:translate-y-3 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0">
            <SignInPanel
              variant="dialog"
              next={safeNext(next)}
              onSignedIn={() => onOpenChange(false)}
              renderTitle={({ id, className, children }) => (
                <Dialog.Title id={id} className={className}>
                  {children}
                </Dialog.Title>
              )}
            />
            <Dialog.Close
              aria-label="Close"
              className="absolute top-3.5 right-3.5 grid h-9 w-9 place-items-center rounded-full text-[var(--ink-soft)] transition-colors hover:bg-[var(--field)] hover:text-[var(--ink)]"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={2} />
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
