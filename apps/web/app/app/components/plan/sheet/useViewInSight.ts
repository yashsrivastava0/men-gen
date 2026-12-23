import { type RefObject, useEffect } from "react";
import type { PlanView } from "../address";

/** Where the line of views is longer than the sheet is wide, the view that is open is brought into sight. */
export function useViewInSight(head: RefObject<HTMLElement | null>, view: PlanView): void {
  useEffect(() => {
    if (view)
      head.current?.querySelector("[data-pressed]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [head, view]);
}
