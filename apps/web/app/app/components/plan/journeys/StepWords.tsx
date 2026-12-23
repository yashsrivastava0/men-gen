import { cn } from "~/lib/cn";
import type { PlanJourney } from "~/session/types";
import { StepNumber } from "./StepNumber";
import type { Step } from "./steps";

/** Where a step happens, the whole way with this step marked, and at its end what can go wrong. */
export function StepWords({
  journey,
  steps,
  at,
  onStep,
  onScreen,
}: {
  journey: PlanJourney;
  steps: readonly Step[];
  /** From 1. */
  at: number;
  onStep: (step: number) => void;
  /** Everything about the screen of this step. */
  onScreen: (screenId: string) => void;
}) {
  const step = steps[at - 1];
  if (!step) return null;
  return (
    <>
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
      {at === steps.length && journey.exceptions && journey.exceptions.length > 0 && (
        <>
          <h3 className="t-small mt-6 text-ink-faint">When it goes wrong</h3>
          <ul className="t-body mt-1.5 space-y-1.5 text-ink-soft">
            {journey.exceptions.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
