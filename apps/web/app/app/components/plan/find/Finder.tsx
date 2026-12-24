import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { CornerDownLeft, Route, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScreenTile } from "~/components/phone/ScreenTile";
import type { PreviewModel } from "~/components/phone/types";
import { Button, IconButton } from "~/components/ui/Button";
import { Kbd } from "~/components/ui/Tip";
import { drawScreen } from "~/session/model";
import type { PlanIndex } from "../planIndex";
import { findPlaces, type Place, type PlaceGroup, placesIn } from "./find";

const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const FIND_KEYS = MAC ? "⌘ K" : "Ctrl K";

/** The way into the finder: words where there is room and many screens, else only the glass. */
export function FindButton({ wide, onOpen }: { wide: boolean; onOpen: () => void }) {
  return (
    <>
      {wide && (
        <Button
          size="sm"
          look="quiet"
          onClick={onOpen}
          aria-keyshortcuts="Control+K Meta+K"
          // a long title takes some of its width, so that the views never jump to another line
          className="hidden h-10 w-52 min-w-28 shrink justify-start gap-2 rounded-full bg-sunk px-3.5 font-[540] text-ink-soft @min-[940px]/sheet:inline-flex"
        >
          <Search className="h-4 w-4" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-left">Find a screen</span>
          <Kbd>{FIND_KEYS}</Kbd>
        </Button>
      )}
      <IconButton
        label="Find a screen, an area or a journey"
        keys={FIND_KEYS}
        size={36}
        onClick={onOpen}
        className={wide ? "@min-[940px]/sheet:hidden" : undefined}
      >
        <Search className="h-[18px] w-[18px]" />
      </IconButton>
    </>
  );
}

/** Ctrl K, or Command K on a Mac, wherever the focus is. */
export function useFindKeys(onOpen: () => void) {
  const latest = useRef(onOpen);
  latest.current = onOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      e.preventDefault();
      latest.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Any screen, area or journey by a few letters of it. Picking one closes this and goes there. */
export function Finder({
  open,
  onOpenChange,
  index,
  model,
  onGo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  index: PlanIndex;
  model: PreviewModel;
  onGo: (place: Place) => void;
}) {
  const places = useMemo(() => placesIn(index), [index]);
  const [question, setQuestion] = useState("");
  const groups = useMemo(() => findPlaces(places, question), [places, question]);
  // whoever went somewhere goes on from there; whoever only closed it is back at the button
  const went = useRef(false);
  const from = useRef<Element | null>(null);
  const was = useRef(false);
  if (was.current !== open) {
    was.current = open;
    // not when it has closed: the dialog asks where to go only after that
    if (open) went.current = false;
    if (open) from.current = document.activeElement;
  }
  const go = (place: Place) => {
    went.current = true;
    onOpenChange(false);
    onGo(place);
  };
  return (
    <Dialog.Root
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(now) => {
        if (!now) setQuestion("");
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[var(--dialog-scrim)] transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          finalFocus={() =>
            went.current || !(from.current instanceof HTMLElement) || from.current === document.body
              ? false
              : from.current
          }
          className="paper sheet fixed top-[min(14dvh,120px)] left-1/2 z-50 flex max-h-[min(72dvh,600px)] w-[min(620px,calc(100vw-24px))] -translate-x-1/2 flex-col overflow-hidden outline-none transition-[transform,opacity] duration-200 ease-glide data-[ending-style]:-translate-y-1.5 data-[ending-style]:opacity-0 data-[starting-style]:-translate-y-1.5 data-[starting-style]:opacity-0"
        >
          <Dialog.Title className="sr-only">Find something in the plan</Dialog.Title>
          <Autocomplete.Root
            inline
            open={open}
            items={groups}
            mode="none"
            value={question}
            onValueChange={setQuestion}
            itemToStringValue={(place: Place) => place.name}
            autoHighlight="always"
            keepHighlight
          >
            <div className="flex items-center gap-3 border-b border-line py-1 pr-4 pl-5">
              <Search className="h-5 w-5 shrink-0 text-ink-faint" aria-hidden="true" />
              <Autocomplete.Input
                // the dialog would move the focus a moment later, and by then a fast person has typed
                autoFocus
                aria-label="Find a screen, an area or a journey"
                placeholder="A screen, an area or a journey"
                className="h-13 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-faint"
              />
              <Kbd className="h-6 px-1.5">Esc</Kbd>
            </div>
            <Autocomplete.Empty className="t-body px-6 py-8 text-ink-soft empty:hidden">
              Nothing in the plan is called that. If it should be there, write it to us.
            </Autocomplete.Empty>
            <Autocomplete.List className="scrollbar-soft min-h-0 flex-1 scroll-py-10 overflow-y-auto overscroll-contain px-2 pb-2 empty:hidden">
              {(group: PlaceGroup) => (
                <Autocomplete.Group key={group.value} items={group.items}>
                  <Autocomplete.GroupLabel className="t-mark sticky top-0 z-10 bg-paper px-3 pt-3 pb-1.5 text-ink-faint">
                    {group.value}
                  </Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(place: Place) => (
                      <Autocomplete.Item
                        key={`${place.kind}-${place.id}`}
                        value={place}
                        onClick={() => go(place)}
                        className="group flex min-h-12 cursor-pointer items-center gap-3 rounded-[12px] px-3 py-1.5 outline-none select-none data-[highlighted]:bg-hover"
                      >
                        <Picture place={place} model={model} />
                        <span className="min-w-0 flex-1">
                          <span className="t-label block truncate">{place.name}</span>
                          <span className="t-small block truncate text-ink-soft">{place.where}</span>
                        </span>
                        {place.entry?.later && <span className="t-small text-ink-faint">for later</span>}
                        <CornerDownLeft
                          className="h-4 w-4 shrink-0 text-ink-faint opacity-0 group-data-[highlighted]:opacity-100"
                          aria-hidden="true"
                        />
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
          </Autocomplete.Root>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A screen is found by its picture faster than by its name; the others get a quiet mark. */
function Picture({ place, model }: { place: Place; model: PreviewModel }) {
  const { entry } = place;
  return (
    <span className="grid w-11 shrink-0 place-items-center">
      {entry ? (
        <ScreenTile
          screen={drawScreen(model, entry.screen)}
          kind={entry.app.kind}
          model={model}
          className={entry.app.kind === "web" ? "w-11" : "w-[19px]"}
        />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-tone-tint text-tone-ink">
          {place.kind === "journey" ? (
            <Route className="h-4 w-4" aria-hidden="true" />
          ) : (
            <span className="t-mark tabular">{place.size}</span>
          )}
        </span>
      )}
    </span>
  );
}
