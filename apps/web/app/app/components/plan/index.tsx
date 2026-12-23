import { ApprovalBar } from "~/components/studio/parts";
import { useStudio } from "~/session/session";
import { count, openPoints } from "~/session/wording";
import { Before } from "./side/Before";
import { Checked } from "./side/Checked";
import { useChoosing } from "./usePlan";

/** Step 4: every screen on the stage; on the left what the person agrees to, and the check above the yes. */
export function Side() {
  const doc = useStudio((s) => s.plan?.doc ?? null);
  const choosing = useChoosing();
  if (choosing)
    return (
      <p className="t-body text-ink">
        Your app has {count(choosing.first.length + choosing.later.length, "feature")}. Before I write every
        screen, please say what belongs in the first version.
      </p>
    );
  return doc && <Before doc={doc} />;
}

export function Dock() {
  const check = useStudio((s) => s.plan?.doc?.check);
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const open = check?.items.filter((i) => i.blocking) ?? [];
  return (
    <>
      {/* that nobody read it twice only matters until the person has said yes */}
      {check && !(approved && check.state === "not_run") && <Checked check={check} />}
      <ApprovalBar
        gate="plan"
        known={`${openPoints(open)}.`}
        next="Next: we build the screens. You see them before the data is built."
      />
    </>
  );
}

export { Main } from "./Main";
