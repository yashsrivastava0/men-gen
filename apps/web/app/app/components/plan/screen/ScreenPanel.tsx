import { MessageCircle, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useDesk, usePage } from "~/components/studio/desk";
import { Button, IconButton } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import type { PlanIndex, ScreenEntry } from "../planIndex";
import { ScreenWords } from "./ScreenWords";

/** The words beside an open screen: where it belongs, what it is for, and everything the plan says about it. */
export function ScreenPanel({
  entry,
  index,
  written,
  onClose,
  onJourney,
}: {
  entry: ScreenEntry;
  index: PlanIndex;
  written: boolean;
  onClose: () => void;
  onJourney: (journeyId: string, step: number) => void;
}) {
  const { screen, area, app } = entry;
  const { readOnly } = usePage();
  const ask = useDesk((s) => s.ask);
  // turning to the next screen starts its words at the top
  const scroller = useRef<HTMLElement>(null);
  useEffect(() => {
    if (screen.id) scroller.current?.scrollTo({ top: 0 });
  }, [screen.id]);
  return (
    <>
      <div className="flex items-center gap-3 pt-4 pr-4 pb-1 pl-6">
        <p className="t-mark min-w-0 flex-1 truncate text-tone-ink">
          {index.apps.length > 1 && `${app.name} · `}
          {area.name}
        </p>
        <p className="t-small tabular text-ink-faint">
          {index.screens.indexOf(entry) + 1} of {index.screens.length}
        </p>
        <IconButton label="Close" keys="Esc" onClick={onClose}>
          <X className="h-5 w-5" />
        </IconButton>
      </div>
      <Scroll ref={scroller} label={`About ${screen.name}`} className="min-h-0 flex-1 px-6 pb-7">
        <h2 tabIndex={-1} className="t-head outline-none">
          {screen.name}
        </h2>
        <p className="t-body mt-1.5 text-ink-soft">{screen.purpose}</p>
        <ScreenWords entry={entry} index={index} written={written} onJourney={onJourney} />
      </Scroll>
      {!readOnly && (
        <div className="border-t border-line px-6 py-3">
          <Button className="w-full" onClick={() => ask(screen.name)}>
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            Ask about this screen
          </Button>
        </div>
      )}
    </>
  );
}
