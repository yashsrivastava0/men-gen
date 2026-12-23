import { PlanSheet } from "./sheet/PlanSheet";
import { usePlan } from "./usePlan";

/** The stage of the plan step. */
export function Main() {
  const plan = usePlan();
  return (
    <div className="h-full p-3 md:p-4">
      {plan.index ? <PlanSheet plan={plan} index={plan.index} /> : <div className="paper sheet h-full" />}
    </div>
  );
}
