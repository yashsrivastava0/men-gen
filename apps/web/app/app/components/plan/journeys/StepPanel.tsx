import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import type { PlanJourney } from "~/session/types";
import type { PlanIndex } from "../planIndex";
import { StepWords } from "./StepWords";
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
        <StepWords journey={journey} steps={steps} at={at} onStep={onStep} onScreen={onScreen} />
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
