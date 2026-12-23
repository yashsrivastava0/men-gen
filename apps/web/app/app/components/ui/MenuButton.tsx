import type { LucideIcon } from "lucide-react";
import { type ComponentProps, type KeyboardEvent, type ReactNode, useId, useRef, useState } from "react";

export interface MenuEntry {
  label: string;
  icon: LucideIcon;
  /** The key that does the same without the menu. */
  keys?: string;
  onPick: () => void;
  /** What it does puts the focus somewhere itself; the menu does not give it back to its button. */
  focuses?: boolean;
  /** A line above it: it is of another kind than the ones before. */
  apart?: boolean;
}

type Popup = typeof import("./MenuPopup").MenuPopup;

/**
 * The menu itself (Base UI, about 60 KB with what it needs) comes when a menu button is first pointed at,
 * touched or focused: long before the finger is up again, and never for someone who opens no menu.
 */
let popup: Popup | null = null;
let coming: Promise<void> | null = null;
function fetchPopup(): Promise<void> {
  coming ??= import("./MenuPopup").then(
    (module) => {
      popup = module.MenuPopup;
    },
    // no connection: the next touch asks again
    () => {
      coming = null;
    },
  );
  return coming;
}

/** A button that opens a menu. The button is light and there from the start; its menu is fetched. */
export function MenuButton({
  entries,
  head,
  children,
  ...rest
}: ComponentProps<"button"> & {
  entries: readonly MenuEntry[];
  /** Stands above the entries: whose menu it is. */
  head?: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [byKey, setByKey] = useState(false);
  const [here, setHere] = useState(popup !== null);
  const Popup = here ? popup : null;

  const fetchIt = () => {
    if (here) return;
    void fetchPopup().then(() => {
      setHere(popup !== null);
      if (!popup) setOpen(false);
    });
  };
  const show = (withKey: boolean) => {
    fetchIt();
    setByKey(withKey);
    setOpen(true);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    show(true);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open && here}
        aria-controls={open && here ? id : undefined}
        data-popup-open={open ? "" : undefined}
        onPointerEnter={fetchIt}
        onPointerDown={fetchIt}
        onFocus={fetchIt}
        onKeyDown={onKeyDown}
        // Enter and Space click too, without a count of clicks
        onClick={(e) => (open ? setOpen(false) : show(e.detail === 0))}
        {...rest}
      >
        {children}
      </button>
      {Popup && (
        <Popup
          id={id}
          button={button}
          open={open}
          onOpenChange={setOpen}
          byKey={byKey}
          entries={entries}
          head={head}
        />
      )}
    </>
  );
}
