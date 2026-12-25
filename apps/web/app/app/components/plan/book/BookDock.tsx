import { Undo2 } from "lucide-react";
import { useEffect, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { useSend, useSession, useStudio } from "~/session/session";
import type { ChangeCost, ChangePlan } from "~/session/types";
import { count } from "~/session/wording";
import { type Choices, useChoices } from "./choice";

/** Choices are made one after the other: the cost is asked for when nothing more was touched for so long. */
const SETTLED_MS = 400;

const changeOf = (hash: string, { offers, answers, look }: Choices): ChangePlan => ({
  type: "change_plan",
  hash,
  offers,
  answers,
  ...(look ? { look } : {}),
});

/** What the choices would cost, or null while nobody knows. A new choice makes the old answer void. */
function useCost(change: ChangePlan | null): ChangeCost | null {
  const session = useSession();
  // the look alone costs nothing, so another one asks nothing new
  const about = change && JSON.stringify({ ...change, look: undefined });
  const [known, setKnown] = useState<{ about: string; cost: ChangeCost | null } | null>(null);
  useEffect(() => {
    if (!about) return;
    let left = false;
    const wait = window.setTimeout(async () => {
      const cost = await session.cost(JSON.parse(about) as ChangePlan);
      if (!left) setKnown({ about, cost });
    }, SETTLED_MS);
    return () => {
      left = true;
      window.clearTimeout(wait);
    };
  }, [about, session]);
  return known && known.about === about ? known.cost : null;
}

/** Under the conversation: first "Update the plan" when something was chosen, then the yes with the look. */
export function BookDock() {
  const { readOnly } = usePage();
  const send = useSend();
  const choices = useChoices();
  const doc = useStudio((s) => s.plan?.doc ?? null);
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const busyElsewhere = useStudio((s) => s.work !== null || s.failure !== null);
  const halfWay = useStudio(
    (s) => (s.work?.kind === "updating_plan" && s.work.stopped) || s.failure?.work === "updating_plan",
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const change = doc && choices && choices.changes > 0 ? changeOf(doc.hash, choices) : null;
  const cost = useCost(approved || readOnly || busyElsewhere ? null : change);
  if (!doc?.book || !choices) return null;
  const look = doc.book.looks.find((l) => l.number === choices.look);

  if (!approved && !readOnly) {
    if (halfWay) return <TakeBack />;
    // while it is written again, or after it stopped, there is nothing to say yes to
    if (busyElsewhere) return null;
    if (change) {
      const update = async () => {
        setBusy(true);
        setProblem(null);
        const result = await send(change);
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
            <Button
              look="go"
              size="lg"
              busy={busy}
              disabled={cost?.fits === false}
              onClick={() => void update()}
              className="flex-1"
            >
              Update the plan
            </Button>
            <Button look="quiet" size="lg" className="px-4" onClick={choices.forget}>
              Undo
            </Button>
          </div>
          <p className="t-small mt-2 text-center text-ink-faint">
            {count(choices.changes, "choice")} to write in. Then you approve the new version.
          </p>
          <p
            role="status"
            className={cn(
              "t-small text-center text-ink-faint empty:hidden",
              cost?.fits === false && "text-warn-ink",
            )}
          >
            {cost?.text}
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

/** The choices were not written in to the end. The plan from before them is whole, and can be had back. */
function TakeBack() {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const back = async () => {
    setBusy(true);
    await send({ type: "take_back" });
    setBusy(false);
  };
  return (
    <div className="border-t border-line px-5 py-4">
      <Button look="paper" size="lg" busy={busy} onClick={() => void back()} className="w-full">
        {!busy && <Undo2 className="h-4 w-4" aria-hidden="true" />} Take the change back
      </Button>
      <p className="t-small mt-2 text-center text-ink-faint">
        Your plan from before the change is still there. You can approve it then, or choose again.
      </p>
    </div>
  );
}
