import { Menu } from "@base-ui/react/menu";
import { Fragment, type ReactNode, type RefObject, useEffect, useRef } from "react";
import { cn } from "~/lib/cn";
import type { MenuEntry } from "./MenuButton";
import { Kbd, MENU_ITEM, POPUP } from "./Tip";

/** The menu of a MenuButton, hung on that button. Only MenuButton uses it, and fetches it when needed. */
export function MenuPopup({
  id,
  button,
  open,
  onOpenChange,
  byKey,
  entries,
  head,
}: {
  id: string;
  button: RefObject<HTMLButtonElement | null>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opened with the keyboard: the first entry has the focus. */
  byKey: boolean;
  entries: readonly MenuEntry[];
  head?: ReactNode;
}) {
  const first = useRef<HTMLDivElement>(null);
  // the entry just picked puts the focus somewhere itself
  const focusGoes = useRef(false);
  useEffect(() => {
    if (open) focusGoes.current = false;
  }, [open]);
  useEffect(() => {
    if (!open || !byKey) return;
    // Base UI gives the focus to the menu first
    const id = window.setTimeout(() => first.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [open, byKey]);
  return (
    <Menu.Root
      open={open}
      onOpenChange={(next, details) => {
        // a press on the button itself: the button closes the menu, this would open it again
        const target = details.event.target;
        if (!next && details.reason === "outside-press" && button.current?.contains(target as Node)) {
          details.cancel();
          return;
        }
        onOpenChange(next);
      }}
    >
      <Menu.Portal>
        <Menu.Positioner anchor={button} sideOffset={10} align="end" className="z-[70]">
          <Menu.Popup
            id={id}
            finalFocus={() => (focusGoes.current ? false : button.current)}
            className={cn(POPUP, "min-w-52 p-1.5")}
          >
            {head}
            {entries.map(({ label, icon: Icon, keys, onPick, focuses, apart }, i) => (
              <Fragment key={label}>
                {apart && <Menu.Separator className="mx-3 my-1 h-px bg-line" />}
                <Menu.Item
                  ref={i === 0 ? first : undefined}
                  label={label}
                  onClick={() => {
                    focusGoes.current = focuses === true;
                    onPick();
                  }}
                  className={MENU_ITEM}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" /> {label}
                  {keys && <Kbd className="ml-auto">{keys}</Kbd>}
                </Menu.Item>
              </Fragment>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
