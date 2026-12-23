import { ReleaseBoard } from "./releases/ReleaseBoard";
import { PlanSheet } from "./sheet/PlanSheet";
import { useChoosing, usePlan } from "./usePlan";
import { Waiting } from "./waiting/Waiting";

/** The stage of the plan step: what is being decided, what comes first, and then every screen. */
export function Main() {
  const plan = usePlan();
  const choosing = useChoosing();
  const { index } = plan;
  return (
    <div className="h-full p-3 md:p-4">
      {!index ? (
        <Waiting phase={plan.phase} />
      ) : choosing ? (
        <ReleaseBoard releases={choosing} index={index} />
      ) : (
        <PlanSheet plan={plan} index={index} />
      )}
    </div>
  );
}
