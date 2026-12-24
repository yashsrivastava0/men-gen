import { ApprovalBar } from "~/components/studio/parts";
import { useStudio } from "~/session/session";
import { count } from "~/session/wording";
import { BookDock } from "./book/BookDock";
import { BookSide } from "./book/BookSide";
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
  if (doc?.book) return <BookSide doc={doc} />;
  return doc && <Before doc={doc} />;
}

export function Dock() {
  const check = useStudio((s) => s.plan?.doc?.check);
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const book = useStudio((s) => Boolean(s.plan?.doc?.book));
  if (book) return <BookDock />;
  return (
    <>
      {/* that nobody read it twice only matters until the person has said yes */}
      {check && !(approved && check.state === "not_run") && <Checked check={check} />}
      <ApprovalBar
        gate="plan"
        known="What is still open stays open."
        next="Your plan is saved then. Next: how your app gets built."
      />
    </>
  );
}

export { Main } from "./Main";
