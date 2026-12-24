import { Check, ChevronDown, Circle, CircleDashed, PencilLine } from "lucide-react";
import { useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Fold } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useSend, useStudio } from "~/session/session";
import type { Assumption } from "~/session/types";
import { checksOf } from "./brief";
import { Decision, Reasons, useTurns } from "./Decision";
import { InPlace } from "./InPlace";
import { useBeginsInView } from "./inView";

/** "Please check": what we decided for them. The ones that matter come one by one, the small ones folded. */
export function Checks({ bare }: { /** Its heading is already there. */ bare?: boolean }) {
  const { readOnly } = usePage();
  const brief = useStudio((s) => s.brief);
  const approved = useStudio((s) => Boolean(s.approvals.brief));
  const send = useSend();
  const list = useRef<HTMLElement>(null);
  const [showSmall, setShowSmall] = useState(false);
  const checks = brief ? checksOf(brief) : null;
  const undecided = checks?.important.filter((a) => !a.decision).map((a) => a.id) ?? [];
  const settled = readOnly || approved;
  const turns = useTurns(settled ? [] : undecided, "check", list);
  useBeginsInView(list, brief !== null);
  if (!checks || checks.important.length + checks.small.length === 0) return null;

  const { important, small, done } = checks;
  const openSmall = small.filter((a) => !a.decision);
  const item = (a: Assumption) => (
    <Check1
      key={a.id}
      a={a}
      open={turns.open === a.id}
      settled={settled}
      onOpen={(on) => turns.setOpen(a.id, on)}
      onDecided={turns.next}
    />
  );
  return (
    <section ref={list} tabIndex={-1} aria-labelledby="please-check" className="scroll-mt-4 outline-none">
      <div className={cn("flex items-baseline justify-between gap-3", bare && "sr-only")}>
        <h2 id="please-check" className="t-lead">
          {settled ? "What we assumed" : "Please check"}
        </h2>
        {!settled && important.length > 0 && (
          <p className="t-small tabular text-ink-faint">
            {done} of {important.length} checked
          </p>
        )}
      </div>
      <p className="t-small text-ink-soft">
        {settled
          ? "The Brief was approved with these."
          : `We decided these for you. ${bare ? "What you do not check stays as it is." : "They change your app the most."}`}
      </p>
      {important.length > 0 && <ul className="-mx-1.5 mt-2.5 flex flex-col gap-1">{important.map(item)}</ul>}
      {small.length > 0 && (
        <div className="mt-2.5 border-t border-line pt-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={showSmall}
              onClick={() => setShowSmall((v) => !v)}
              className="t-label -ml-2 flex min-h-9 items-center gap-1.5 rounded-full px-2 text-ink-soft hover:bg-hover hover:text-ink max-md:min-h-11"
            >
              {small.length === 1 ? "1 smaller one" : `${small.length} smaller ones`}
              <ChevronDown
                aria-hidden="true"
                className={cn("h-4 w-4 transition-transform duration-200", showSmall && "rotate-180")}
              />
            </button>
            {!settled &&
              (openSmall.length > 0 ? (
                <Button
                  size="sm"
                  className="max-md:h-11"
                  onClick={() => {
                    for (const a of openSmall)
                      void send({ type: "decide_assumption", id: a.id, decision: "keep" });
                  }}
                >
                  Keep {openSmall.length === small.length ? "them all" : `the other ${openSmall.length}`}
                </Button>
              ) : (
                <span className="t-small flex items-center gap-1.5 text-ok-ink">
                  <Check className="h-4 w-4" aria-hidden="true" /> All checked
                </span>
              ))}
          </div>
          <Fold open={showSmall} className="-mx-1.5">
            <ul className="flex flex-col gap-1 px-px pt-1 pb-2">{small.map(item)}</ul>
          </Fold>
        </div>
      )}
    </section>
  );
}

const OUTCOME = { keep: "Kept", change: "Changed" } as const;

function Check1({
  a,
  open,
  settled,
  onOpen,
  onDecided,
}: {
  a: Assumption;
  open: boolean;
  settled: boolean;
  onOpen: (open: boolean) => void;
  onDecided: () => void;
}) {
  const send = useSend();
  const [changing, setChanging] = useState(false);
  const Mark =
    a.decision === "keep" ? Check : a.decision === "change" ? PencilLine : settled ? CircleDashed : Circle;
  const own = a.decision === "change" && a.value;
  return (
    <Decision
      id={`check-${a.id}`}
      mark={
        <Mark
          aria-hidden="true"
          strokeWidth={a.decision ? 2.4 : 2}
          className={cn("h-[18px] w-[18px]", a.decision ? "text-ok-ink" : "text-ink-faint")}
        />
      }
      text={own ? (a.value ?? a.text) : a.text}
      outcome={a.decision ? OUTCOME[a.decision] : undefined}
      open={open}
      onOpen={(on) => {
        onOpen(on);
        if (!on) setChanging(false);
      }}
    >
      <Reasons
        rows={[
          own ? ["Before", a.text] : null,
          a.why ? ["Why", a.why] : null,
          a.effect ? ["If not", a.effect] : null,
        ]}
      />
      {!settled &&
        (changing ? (
          <div className="mt-3">
            <InPlace
              inCard
              label="What it should be"
              value={own ? (a.value ?? "") : a.text}
              onLeave={() => setChanging(false)}
              onSave={async (value) => {
                const result = await send({
                  type: "decide_assumption",
                  id: a.id,
                  decision: "change",
                  value,
                });
                if (result.ok) {
                  setChanging(false);
                  onDecided();
                }
                return result;
              }}
            />
          </div>
        ) : (
          <div className="mt-3 flex gap-2">
            {!own && (
              <Button
                size="sm"
                look={a.decision === "keep" ? "paper" : "tone"}
                className="min-w-20 max-md:h-11"
                onClick={() => {
                  void send({ type: "decide_assumption", id: a.id, decision: "keep" });
                  onDecided();
                }}
              >
                Keep
              </Button>
            )}
            <Button size="sm" className="min-w-20 max-md:h-11" onClick={() => setChanging(true)}>
              Change
            </Button>
          </div>
        ))}
    </Decision>
  );
}
