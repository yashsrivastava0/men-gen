import { useEffect, useMemo, useRef } from "react";
import { Decision, Reasons, useTurns } from "~/components/brief/Decision";
import { useBeginsInView } from "~/components/brief/inView";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { useSend, useStudio } from "~/session/session";
import type { Fact, ResearchChange } from "~/session/types";
import { count } from "~/session/wording";
import { outcomeOf, sitesOf } from "./board";
import { useEvidence } from "./evidence";
import { Disc } from "./Finding";
import { Ideas } from "./Ideas";
import { SiteMark } from "./Site";

const OUTCOME = { add: "Added", leave: "Left out" } as const;
const NONE: never[] = [];

/** From this many open suggestions on, one button can take them all. It stands on top: lists can be long. */
const MANY = 3;

/** "What this changes in your app": what we found, turned into things to say yes or no to. */
export function Changes({ bare }: { /** Its heading is already there. */ bare?: boolean }) {
  const { readOnly } = usePage();
  const result = useStudio((s) => s.research?.result ?? null);
  const facts = useStudio((s) => s.research?.facts ?? NONE);
  const planned = useStudio((s) => Boolean(s.plan));
  const send = useSend();
  const list = useRef<HTMLElement>(null);
  const changes = result?.changes ?? NONE;
  const settled = readOnly || planned;
  const open = changes.filter((c) => !c.decision);
  const turns = useTurns(settled ? NONE : open.map((c) => c.id), "change", list);
  const byId = useMemo(() => new Map(facts.map((f) => [f.id, f])), [facts]);
  useBeginsInView(list, result !== null);

  // a number on the page of findings leads here
  const asked = useEvidence((s) => s.toChange);
  const { setOpen } = turns;
  useEffect(() => {
    if (!asked) return;
    setOpen(asked.change, true);
    document.getElementById(`change-${asked.change}`)?.focus({ preventScroll: true });
  }, [asked, setOpen]);

  if (!result) return null;
  const found = facts.some((f) => f.state === "checked");
  if (changes.length === 0 && result.ideas) return <Ideas ideas={result.ideas} bare={bare} />;
  if (changes.length === 0)
    return (
      <p className="t-body text-ink-soft">
        {found
          ? "Nothing here needs a decision from you. The plan uses your Brief and what we found."
          : "Nothing here needs a decision from you. The plan follows your Brief."}
      </p>
    );
  return (
    <section ref={list} tabIndex={-1} aria-labelledby="changes" className="scroll-mt-4 outline-none">
      <div className={cn("flex items-baseline justify-between gap-3", bare && "sr-only")}>
        <h2 id="changes" className="t-lead">
          What this changes in your app
        </h2>
        {!settled && (
          <p className="t-small tabular shrink-0 text-ink-faint">
            {changes.length - open.length} of {changes.length}
            <span className="max-[1119px]:sr-only"> decided</span>
          </p>
        )}
      </div>
      <div
        className={cn(
          "flex items-center justify-between gap-3",
          !settled && changes.length >= MANY && "min-h-10 max-md:min-h-12",
        )}
      >
        <p className="t-small text-ink-soft">
          {settled
            ? "The plan was written with these."
            : open.length > 0
              ? "What you leave open follows our suggestion."
              : "You can change these until the plan is written."}
        </p>
        {!settled && open.length >= MANY && (
          <Button
            size="sm"
            className="shrink-0 max-md:h-11"
            aria-label={`Take all ${open.length} suggestions`}
            onClick={() => {
              for (const c of open) void send({ type: "decide_change", id: c.id, decision: c.suggested });
            }}
          >
            Take all {open.length}
          </Button>
        )}
      </div>
      <ul className="-mx-1.5 mt-2 flex flex-col gap-1">
        {changes.map((c, i) => (
          <Change
            key={c.id}
            c={c}
            n={i + 1}
            facts={c.factIds.flatMap((id) => byId.get(id) ?? [])}
            open={turns.open === c.id}
            settled={settled}
            onOpen={(on) => turns.setOpen(c.id, on)}
            onDecided={turns.next}
          />
        ))}
      </ul>
    </section>
  );
}

function Change({
  c,
  n,
  facts,
  open,
  settled,
  onOpen,
  onDecided,
}: {
  c: ResearchChange;
  n: number;
  facts: readonly Fact[];
  open: boolean;
  settled: boolean;
  onOpen: (open: boolean) => void;
  onDecided: () => void;
}) {
  const send = useSend();
  const picked = useEvidence((s) => (s.fact ? c.factIds.includes(s.fact) : s.change === c.id));
  const byFact = useEvidence((s) => s.fact !== null && c.factIds.includes(s.fact));
  const { pointChange, showFacts } = useEvidence.getState();
  useEffect(() => {
    if (byFact) document.getElementById(`change-${c.id}`)?.scrollIntoView({ block: "nearest" });
  }, [byFact, c.id]);

  const outcome = settled ? outcomeOf(c) : c.decision;
  const decide = (decision: "add" | "leave") => {
    void send({ type: "decide_change", id: c.id, decision });
    onDecided();
  };
  return (
    <Decision
      id={`change-${c.id}`}
      mark={<Disc n={n} lit={picked || outcome === "add"} />}
      text={c.text}
      outcome={outcome && OUTCOME[outcome]}
      open={open}
      onOpen={onOpen}
      picked={byFact}
      onPoint={(on) => pointChange(on ? c.id : null)}
    >
      <Reasons rows={[["Why", c.why], c.seen ? ["Seen", c.seen] : null]} />
      {facts.length > 0 && (
        <button
          type="button"
          onClick={() => showFacts(c.id)}
          className="t-small -ml-1.5 mt-2 flex min-h-8 items-center gap-2 rounded-full px-1.5 pr-3 font-[600] text-tone-ink hover:bg-tone-tint max-md:min-h-11"
        >
          <span className="flex gap-1">
            {sitesOf(facts).map((site) => (
              <SiteMark key={site} site={site} />
            ))}
          </span>
          {count(facts.length, "finding")} behind this
        </button>
      )}
      {!settled && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            look={look(c, "add")}
            className="min-w-20 max-md:h-11"
            onClick={() => decide("add")}
          >
            Add
          </Button>
          <Button
            size="sm"
            look={look(c, "leave")}
            className="min-w-20 max-md:h-11"
            onClick={() => decide("leave")}
          >
            Leave out
          </Button>
          {!c.decision && (
            <p className="t-small ml-1 text-ink-faint">
              We would {c.suggested === "add" ? "add it" : "leave it out"}.
            </p>
          )}
        </div>
      )}
    </Decision>
  );
}

/** The one we suggest is filled in; once decided, neither asks for attention any more. */
const look = (c: ResearchChange, action: "add" | "leave") =>
  !c.decision && c.suggested === action ? "tone" : "paper";
