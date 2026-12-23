import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import type { PlanDoc } from "~/session/types";
import { usePlanPlace } from "../address";
import { changedInWords, type ScreensChanged } from "./screensChanged";

/** One sentence about the number of screens; behind it which ones are new, what each is for, and where. */
export function NewScreens({ changed, doc }: { changed: ScreensChanged; doc: PlanDoc }) {
  const { open: openPlace } = usePlanPlace();
  const [open, setOpen] = useState(false);
  const id = useId();
  const { added, gone } = changed;
  const appOf = (areaId: string) => {
    const appId = doc.areas.find((a) => a.id === areaId)?.appId;
    return doc.apps.length > 1 ? doc.apps.find((a) => a.id === appId)?.name : undefined;
  };
  return (
    <div>
      <p className="t-body text-ink">{changedInWords(changed)}</p>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="t-mark -ml-2 flex min-h-8 items-center gap-1 rounded-full px-2 text-tone-ink hover:bg-hover"
      >
        {open ? "Hide them" : "Show which"}
        <ChevronDown
          aria-hidden="true"
          className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <div id={id}>
        <Fold open={open}>
          {open && (
            <ul className="mt-1 mb-1 space-y-2 border-l-2 border-tone-rim pl-3">
              {added.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => openPlace({ screen: s.id, step: null })}
                    className="group relative w-full text-left after:absolute after:-inset-x-2 after:-inset-y-1 after:content-['']"
                  >
                    <span className="t-label underline decoration-line-strong underline-offset-3 group-hover:decoration-current">
                      {s.name}
                    </span>
                    {appOf(s.areaId) && <span className="t-small text-ink-faint"> · {appOf(s.areaId)}</span>}
                    <span className="t-small block text-ink-soft">{s.purpose}</span>
                  </button>
                </li>
              ))}
              {gone.map((s) => (
                <li key={s.id}>
                  <span className="t-label text-ink-soft">{s.name}</span>
                  <span className="t-small block text-ink-soft">
                    Was in your Brief, is no screen of its own now
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Fold>
      </div>
    </div>
  );
}
