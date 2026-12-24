import { type RefObject, useCallback, useEffect, useRef } from "react";

/** What opens this screen, where it can be seen now: its tile on the map, its row in a list. */
export const entryTo = (root: HTMLElement | null, id: string): HTMLElement | null => {
  const key = CSS.escape(id);
  const all = root?.querySelectorAll<HTMLElement>(`a[data-tile="${key}"],[data-entry="${key}"]`) ?? [];
  return [...all].find((el) => el.offsetParent !== null) ?? null;
};

/**
 * Whoever leaves a screen goes on where it lies in the plan, also after turning to another one or coming from
 * the finder. Gives back a way to say that they are going somewhere else.
 */
export function useFocusBack(sheet: RefObject<HTMLElement | null>, shown: string | undefined, open: boolean) {
  const last = useRef<string | null>(null);
  useEffect(() => {
    if (shown) {
      last.current = shown;
      // behind the open screen a list keeps up, so the screen goes back into a row that can be seen
      entryTo(sheet.current, shown)?.closest("tr")?.scrollIntoView({ block: "nearest" });
    }
    if (open || last.current === null) return;
    const id = last.current;
    last.current = null;
    const at = document.activeElement;
    // asking about a screen takes the focus to the text box
    if (at && at !== document.body && !sheet.current?.contains(at)) return;
    entryTo(sheet.current, id)?.focus({ preventScroll: true });
  }, [sheet, shown, open]);
  return useCallback(() => {
    last.current = null;
  }, []);
}
