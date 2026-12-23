import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import type { PlanJourney } from "~/session/types";
import type { PlanIndex } from "../planIndex";
import { StepNumber } from "./StepNumber";
import type { Step } from "./steps";

/** The words beside the phone while a journey is walked: this step, large, and where it leads. */
export function StepPanel({
  journey,
  index,
  steps,
  at,
  onStep,
  onScreen,
  onClose,
}: {
  journey: PlanJourney;
  index: PlanIndex;
  steps: readonly Step[];
  /** From 1. */
  at: number;
  onStep: (step: number) => void;
  /** Everything about the screen of this step. */
  onScreen: (screenId: string) => void;
  onClose: () => void;
}) {
  const step = steps[at - 1];
  const next = steps[at];
  const words = useRef<HTMLHeadingElement>(null);
  // a screen reader hears each new step
  const before = useRef(at);
  useEffect(() => {
    if (before.current !== at) words.current?.focus({ preventScroll: true });
    before.current = at;
  }, [at]);
  if (!step) return null;
  return (
    <>
      <div className="flex items-center gap-3 pt-4 pr-4 pb-1 pl-6">
        <p className="t-mark min-w-0 flex-1 truncate text-tone-ink">{journey.name}</p>
        <IconButton label="Close" keys="Esc" onClick={onClose}>
          <X className="h-5 w-5" />
        </IconButton>
      </div>
      <Scroll label={`Steps of ${journey.name}`} className="min-h-0 flex-1 px-6 pb-6">
        <h2 ref={words} tabIndex={-1} className="outline-none">
          <span className="t-small tabular block text-ink-faint">
            {[`Step ${at} of ${steps.length}`, ...index.who(journey.roleIds)].join(" · ")}
          </span>
          <span className="t-head mt-1 block text-balance">{step.text}</span>
        </h2>
        {step.outside ? (
          <p className="t-body mt-3 text-ink-soft">
            This happens outside the app, so there is no screen for it.
          </p>
        ) : (
          step.entry && (
            <p className="t-body mt-3 text-ink-soft">
              On the screen{" "}
              <button
                type="button"
                onClick={() => step.entry && onScreen(step.entry.screen.id)}
                className="font-[620] text-tone-ink underline decoration-1 underline-offset-3 hover:decoration-2"
              >
                {step.entry.screen.name}
              </button>
            </p>
          )
        )}
        <h3 className="t-small mt-7 text-ink-faint">The whole way</h3>
        <ol className="-mx-2 mt-1.5">
          {steps.map((s) => (
            <li key={s.number}>
              <button
                type="button"
                aria-current={s.number === at ? "step" : undefined}
                onClick={() => onStep(s.number)}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-[10px] px-2 py-1.5 text-left hover:bg-hover",
                  s.number === at ? "bg-sunk text-ink" : "text-ink-soft",
                )}
              >
                <StepNumber number={s.number} outside={s.outside} />
                <span className="t-body min-w-0 flex-1 pt-px">{s.text}</span>
              </button>
            </li>
          ))}
        </ol>
        {!next && journey.exceptions && journey.exceptions.length > 0 && (
          <>
            <h3 className="t-small mt-6 text-ink-faint">When it goes wrong</h3>
            <ul className="t-body mt-1.5 space-y-1.5 text-ink-soft">
              {journey.exceptions.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </>
        )}
      </Scroll>
      <div className="flex gap-2 border-t border-line px-6 py-3">
        <Button disabled={at === 1} onClick={() => onStep(at - 1)}>
          <ArrowLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          Back
        </Button>
        {next ? (
          <Button look="tone" className="flex-1" onClick={() => onStep(at + 1)}>
            Next step
            <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </Button>
        ) : (
          <Button look="tone" className="flex-1" onClick={onClose}>
            Done
          </Button>
        )}
      </div>
    </>
  );
}
