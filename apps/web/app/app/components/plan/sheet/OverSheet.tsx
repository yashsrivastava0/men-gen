import { AnimatePresence } from "motion/react";
import type { PreviewModel } from "~/components/phone/types";
import type { PlanJourney } from "~/session/types";
import type { PlanNavigation } from "../address";
import { OUTSIDE } from "../journeys/Outside";
import { StepPanel } from "../journeys/StepPanel";
import type { Step } from "../journeys/steps";
import { menuOf, type PlanIndex, type ScreenEntry } from "../planIndex";
import { Opened, type Turn } from "../screen/Opened";
import { ScreenPanel } from "../screen/ScreenPanel";
import type { Ground } from "../screen/Stand";

/** What is open over the sheet: a screen with all the plan says about it, or a step of a journey. */
export type Over = { screen: ScreenEntry } | { journey: PlanJourney; steps: Step[]; at: number };

/** The screen that stands on the sheet for it; none for a journey that never comes into the app. */
export const screenOf = (over: Over | null): ScreenEntry | undefined =>
  over === null ? undefined : "screen" in over ? over.screen : over.steps[over.at - 1]?.entry;

/** It grows out of the sheet, and is the same phone from screen to screen and from step to step. */
export function OverSheet({
  over,
  index,
  model,
  written,
  ground,
  navigation: { open, turn, close },
}: {
  over: Over | null;
  index: PlanIndex;
  model: PreviewModel;
  written: ReadonlySet<string>;
  ground: Ground;
  navigation: PlanNavigation;
}) {
  const entry = screenOf(over);
  return (
    <AnimatePresence>
      {over && entry && (
        <Opened
          key="over"
          entry={entry}
          menu={menuOf(index, entry)}
          model={model}
          ground={ground}
          label={
            "screen" in over
              ? `The screen ${entry.screen.name}`
              : `${over.journey.name}, step ${over.at} of ${over.steps.length}`
          }
          over={"steps" in over && over.steps[over.at - 1]?.outside ? OUTSIDE : undefined}
          turn={"screen" in over ? turnScreens(index, over.screen) : turnSteps(over)}
        >
          {"screen" in over ? (
            <ScreenPanel
              entry={over.screen}
              index={index}
              written={written.has(entry.screen.id)}
              onClose={() => close({ screen: null })}
              onJourney={(journey, step) => open({ view: "journeys", screen: null, journey, step })}
            />
          ) : (
            <StepPanel
              {...over}
              index={index}
              onStep={(step) => turn({ step })}
              onScreen={(screen) => open({ screen })}
              onClose={() => close({ step: null })}
            />
          )}
        </Opened>
      )}
    </AnimatePresence>
  );

  function turnScreens({ screens }: PlanIndex, now: ScreenEntry): Turn {
    const at = screens.indexOf(now);
    const to = (there: ScreenEntry | undefined, word: string) =>
      there && { label: `${word}: ${there.screen.name}`, go: () => turn({ screen: there.screen.id }) };
    return {
      back: "the plan",
      close: () => close({ screen: null }),
      next: to(screens[at + 1], "Next"),
      previous: to(screens[at - 1], "Before"),
    };
  }

  function turnSteps({ steps, at }: { steps: Step[]; at: number }): Turn {
    const to = (there: Step | undefined, label: string) =>
      there && { label, go: () => turn({ step: there.number }) };
    return {
      back: "the journeys",
      close: () => close({ step: null }),
      next: to(steps[at], "Next step"),
      previous: to(steps[at - 2], "The step before"),
    };
  }
}
