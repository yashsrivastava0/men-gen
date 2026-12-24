import { useState } from "react";
import { useSearchParams } from "react-router";
import { Segmented } from "~/components/ui/bits";
import { NarrowPlan } from "../narrow/NarrowPlan";
import type { PlanIndex } from "../planIndex";
import { PlanSheet } from "../sheet/PlanSheet";
import type { PlanNow } from "../usePlan";
import { BookPage } from "./BookPage";

type Shows = "choices" | "screens";

/** A build book on the stage: first the choices; the map of every screen is one tap away. */
export function BookStage({ plan, index, narrow }: { plan: PlanNow; index: PlanIndex; narrow: boolean }) {
  const [search] = useSearchParams();
  // a link to a screen or a view opens the screens
  const [shows, setShows] = useState<Shows>(search.size > 0 ? "screens" : "choices");
  return (
    <div className="paper sheet flex h-full flex-col overflow-clip">
      <div className="flex justify-center border-b border-line px-3 py-2">
        <Segmented
          label="Plan"
          value={shows}
          onChange={setShows}
          items={[
            { id: "choices", label: "Your choices" },
            { id: "screens", label: "Every screen" },
          ]}
        />
      </div>
      <div className="relative min-h-0 flex-1">
        {shows === "choices" ? (
          <BookPage />
        ) : narrow ? (
          <NarrowPlan plan={plan} index={index} />
        ) : (
          <PlanSheet plan={plan} index={index} />
        )}
      </div>
    </div>
  );
}
