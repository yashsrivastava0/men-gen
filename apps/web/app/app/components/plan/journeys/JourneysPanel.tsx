import { ChevronDown, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "~/components/ui/Button";
import { Fold } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import type { PlanJourney } from "~/session/types";
import { count } from "~/session/wording";
import type { PlanIndex } from "../planIndex";
import { StepNumber } from "./StepNumber";
import { stepsOf } from "./steps";

/**
 * All journeys, beside the map. The one that is open lies on the map as a line with the same numbers; each
 * of its steps can be walked with the phone.
 */
export function JourneysPanel({
  index,
  open,
  onOpen,
  onWalk,
}: {
  index: PlanIndex;
  /** The journey that is on the map; there is always one. */
  open: string;
  onOpen: (journeyId: string) => void;
  onWalk: (journeyId: string, step: number) => void;
}) {
  return (
    <Scroll label="Journeys" className="h-full px-3 pt-1 pb-6">
      <ul className="space-y-1.5">
        {index.journeys.map((j) => (
          <Journey
            key={j.id}
            journey={j}
            index={index}
            open={j.id === open}
            onOpen={() => onOpen(j.id)}
            onWalk={(step) => onWalk(j.id, step)}
          />
        ))}
      </ul>
    </Scroll>
  );
}

function Journey({
  journey,
  index,
  open,
  onOpen,
  onWalk,
}: {
  journey: PlanJourney;
  index: PlanIndex;
  open: boolean;
  onOpen: () => void;
  onWalk: (step: number) => void;
}) {
  const steps = stepsOf(journey, index);
  const shown = steps.some((s) => !s.outside);
  const row = useRef<HTMLLIElement>(null);
  // opened from somewhere else (the finder, a screen), it may lie further down
  useEffect(() => {
    if (open) row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [open]);
  return (
    <li ref={row} className={cn("rounded-[16px] transition-colors duration-300", open && "bg-sunk")}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={onOpen}
          className="flex w-full items-start gap-3 rounded-[16px] px-3 py-3 text-left hover:bg-hover"
        >
          <span className="min-w-0 flex-1">
            <span className="t-label block">{journey.name}</span>
            <span className="t-small mt-0.5 block text-ink-soft">
              {[...index.who(journey.roleIds), count(steps.length, "step")].join(" · ")}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "mt-0.5 h-5 w-5 shrink-0 text-ink-faint transition-transform duration-300",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      </h3>
      <Fold open={open}>
        <div className="px-3 pb-3">
          {journey.goal && <p className="t-body text-ink-soft">{journey.goal}</p>}
          {shown && (
            <Button look="tone" className="mt-3 w-full" onClick={() => onWalk(1)}>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Walk through it
            </Button>
          )}
          <ol className="-mx-1.5 mt-2.5">
            {steps.map((s) => (
              <li key={s.number}>
                <StepLine
                  number={s.number}
                  outside={s.outside}
                  text={s.text}
                  onWalk={shown ? () => onWalk(s.number) : undefined}
                />
              </li>
            ))}
          </ol>
          {journey.exceptions && journey.exceptions.length > 0 && (
            <>
              <h4 className="t-small mt-3 text-ink-faint">When it goes wrong</h4>
              <ul className="t-body mt-1 space-y-1.5 text-ink-soft">
                {journey.exceptions.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Fold>
    </li>
  );
}

function StepLine({
  number,
  outside,
  text,
  onWalk,
}: {
  number: number;
  outside: boolean;
  text: string;
  onWalk: (() => void) | undefined;
}) {
  const line = (
    <>
      <StepNumber number={number} outside={outside} />
      <span className="t-body min-w-0 flex-1 pt-px">{text}</span>
    </>
  );
  const look = "flex w-full items-start gap-2.5 rounded-[10px] px-1.5 py-1.5 text-left";
  return onWalk ? (
    <button type="button" onClick={onWalk} className={cn(look, "hover:bg-hover")}>
      {line}
    </button>
  ) : (
    <span className={look}>{line}</span>
  );
}
