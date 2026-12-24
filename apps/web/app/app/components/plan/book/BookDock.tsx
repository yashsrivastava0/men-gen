import { useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { Button } from "~/components/ui/Button";
import { useSend, useStudio } from "~/session/session";
import { count } from "~/session/wording";
import { useChoices } from "./choice";

/** Under the conversation: first "Update the plan" when something was chosen, then the yes with the look. */
export function BookDock() {
  const { readOnly } = usePage();
  const send = useSend();
  const choices = useChoices();
  const doc = useStudio((s) => s.plan?.doc ?? null);
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const busyElsewhere = useStudio((s) => s.work !== null || s.failure !== null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!doc?.book || !choices) return null;
  const look = doc.book.looks.find((l) => l.number === choices.look);

  if (!approved && !readOnly) {
    // while it is written again, or after it stopped, there is nothing to say yes to
    if (busyElsewhere) return null;
    if (choices.changes > 0) {
      const update = async () => {
        setBusy(true);
        setProblem(null);
        const result = await send({
          type: "change_plan",
          hash: doc.hash,
          offers: choices.offers,
          answers: choices.answers,
          ...(choices.look ? { look: choices.look } : {}),
        });
        if (!result.ok) setProblem(result.text);
        setBusy(false);
      };
      return (
        <div className="border-t border-line px-5 py-4">
          {problem && (
            <p role="alert" className="t-small mb-3 rounded-[12px] bg-warn-tint px-3 py-2 text-warn-ink">
              {problem}
            </p>
          )}
          <div className="flex items-center gap-2">
            <Button look="go" size="lg" busy={busy} onClick={() => void update()} className="flex-1">
              Update the plan
            </Button>
            <Button look="quiet" size="lg" className="px-4" onClick={choices.forget}>
              Undo
            </Button>
          </div>
          <p className="t-small mt-2 text-center text-ink-faint">
            {count(choices.changes, "choice")} to write in. Then you approve the new version.
          </p>
        </div>
      );
    }
  }
  return (
    <ApprovalBar
      gate="plan"
      label="Approve the plan"
      {...(look ? { look: look.number } : {})}
      next={look ? `With the look “${look.name}”. Your plan is saved then.` : "Your plan is saved then."}
    />
  );
}
