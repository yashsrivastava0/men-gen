import { ApprovalBar } from "~/components/studio/parts";
import { useStudio } from "~/session/session";
import { count } from "~/session/wording";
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
        screen, please say what belongs into the first version.
      </p>
    );
  return doc && <Before doc={doc} />;
}

export function Dock() {
  const check = useStudio((s) => s.plan?.doc?.check);
  const open = check?.items.filter((i) => i.blocking).length ?? 0;
  return (
    <>
      {check && <Checked check={check} />}
      <ApprovalBar
        gate="plan"
        known={open === 1 ? "One decision is still open." : `${open} decisions are still open.`}
        next="Next: we build the screens. You see them before the data is built."
      />
    </>
  );
}

export { Main } from "./Main";
