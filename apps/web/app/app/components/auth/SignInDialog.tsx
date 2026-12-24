import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { SignInPanel } from "./SignInPanel";
import { safeNext } from "./signin";

export interface SignInDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Where to go after signing in (default: the projects page). Kept inside the site. */
  next?: string;
  /** Where to go, decided at the moment of signing in; replaces `next` (see SignInPanel). */
  resolveNext?: () => string;
}

/**
 * The example sign-in over the current page. On the homepage "Build my app" opens it when nobody
 * is signed in: the meadow and the typed idea stay behind it, the idea is shown in it, and after
 * signing in the hero phone glides into the workspace (view transition). Same panel as /sign-in;
 * Escape, the close button or a click outside closes it.
 */
export function SignInDialog({ open, onOpenChange, next, resolveNext }: SignInDialogProps) {
  return (
    <Dialog.Root open={open} onOpenChange={(value) => onOpenChange(value)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[var(--dialog-scrim)] backdrop-blur-[6px] transition-opacity duration-300 ease-[var(--ease-glide)] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 py-[max(24px,6vh)] sm:items-center">
          <Dialog.Popup className="relative w-full max-w-[440px] transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] data-[ending-style]:translate-y-2 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:translate-y-3 data-[starting-style]:scale-[0.97] data-[starting-style]:opacity-0">
            <SignInPanel
              variant="dialog"
              next={safeNext(next)}
              resolveNext={resolveNext}
              onSignedIn={() => onOpenChange(false)}
              renderTitle={({ id, className, children }) => (
                <Dialog.Title id={id} className={className}>
                  {children}
                </Dialog.Title>
              )}
            />
            <Dialog.Close
              aria-label="Close"
              // centred on the title's first line, its icon on the panel's right edge of text
              className="absolute top-[21px] right-[15px] grid h-9 w-9 place-items-center rounded-full sm:top-[30px] sm:right-[23px] [@media(max-height:760px)]:sm:top-[21px] [@media(max-height:760px)]:sm:right-[15px] text-[var(--dialog-soft)] transition-colors hover:bg-[var(--dialog-field)] hover:text-[var(--dialog-ink)] focus-visible:outline-[var(--dialog-focus)]"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={2} />
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
