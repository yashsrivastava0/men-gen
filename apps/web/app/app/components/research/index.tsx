import { type ReactNode, useEffect, useRef, useState } from "react";
import { NarrowDock } from "~/components/brief/NarrowDock";
import { goTo } from "~/components/brief/Sections";
import type { Places } from "~/components/brief/travel";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { useStill } from "~/lib/media";
import { useSend, useStudio } from "~/session/session";
import type { ResearchState } from "~/session/types";
import { count } from "~/session/wording";
import { reportOf } from "./board";
import { Cells } from "./Cells";
import { Changes } from "./Changes";
import { useEvidence } from "./evidence";
import { Now } from "./Now";
import { ReportPage } from "./Report";
import { Strip } from "./Strip";
import { useEvidenceInView } from "./useEvidenceInView";
// the dock and the travelling lines are shared with the Brief
import "~/components/brief/brief.css";
import "./research.css";

/** Step 3: the stage shows what is checked and found; the left side turns findings into choices. */
export function Side() {
  // on a phone they have their place in the dock
  return usePage().narrow ? null : <Changes />;
}

export function Dock() {
  const { readOnly, narrow } = usePage();
  const ready = useStudio((s) => Boolean(s.research?.result) && !s.plan && !s.work);
  const left = useStudio((s) => s.research?.result?.changes.filter((c) => !c.decision).length ?? 0);
  const send = useSend();
  const next = "Next: every screen of your app, for you to approve.";
  const goOn = ready && !readOnly && (
    <div className="border-t border-line px-5 py-4">
      <Button look="go" size="lg" className="w-full" onClick={() => void send({ type: "write_plan" })}>
        Write my plan
      </Button>
      <p className="t-small mt-2 text-center text-ink-faint">
        {left > 0 && !narrow
          ? `${count(left, "open choice")} ${left === 1 ? "follows" : "follow"} our suggestion. ${next}`
          : next}
      </p>
    </div>
  );
  return narrow ? <ChangesAbove>{goOn}</ChangesAbove> : goOn;
}

function ChangesAbove({ children }: { children: ReactNode }) {
  const { readOnly } = usePage();
  const [open, setOpen] = useState(false);
  const total = useStudio((s) => s.research?.result?.changes.length ?? 0);
  const left = useStudio((s) =>
    s.plan ? 0 : (s.research?.result?.changes.filter((c) => !c.decision).length ?? 0),
  );
  // the findings are behind the dock: going there closes it, a number on a finding opens it
  const toFacts = useEvidence((s) => s.toFacts);
  const toChange = useEvidence((s) => s.toChange);
  useEffect(() => {
    if (toFacts) setOpen(false);
  }, [toFacts]);
  useEffect(() => {
    if (toChange) setOpen(true);
  }, [toChange]);
  const title =
    left > 0 && !readOnly ? `${count(left, "choice")} for you` : `${count(total, "change")} from research`;
  return (
    <NarrowDock title={total === 0 ? null : title} list={<Changes bare />} open={open} onOpen={setOpen}>
      {children}
    </NarrowDock>
  );
}

export function Main() {
  const research = useStudio((s) => s.research);
  const working = useStudio((s) => s.work?.kind === "researching" && !s.work.stopped);
  const scroller = useRef<HTMLElement>(null);
  const places = useRef<Places>(new Map());
  const still = useStill();
  // someone reading a topic when the research ends keeps it until they close it
  const [reading, setReading] = useState<string | null>(null);
  useEvidenceInView(scroller, research?.result?.changes);
  if (!research) return <div className="paper sheet absolute inset-3 md:inset-4" />;
  const { result, topics } = research;
  const go = (topicId: string) => {
    // a topic without findings has no part of its own: what we did not find is told at the end
    const own = `topic-${topicId}`;
    goTo(scroller.current, document.getElementById(own) ? own : "research-gaps", { still, gap: 104 });
  };
  return (
    <div className="flex h-full justify-center p-3 md:p-4">
      <Scroll
        ref={scroller}
        label="What we found"
        className="paper sheet h-full min-w-0 max-w-[1160px] flex-1"
      >
        <div className="research-doc">
          <div className="research-page">
            <Head research={research} />
            <Strip topics={topics} onGo={go} />
            {result && reading === null ? (
              <ReportPage research={research} result={result} places={places} scroller={scroller} />
            ) : (
              <>
                <Now now={research.now} topics={topics} working={working} />
                <Cells research={research} places={places} open={reading} onOpen={setReading} />
              </>
            )}
          </div>
        </div>
      </Scroll>
    </div>
  );
}

function Head({ research }: { research: ResearchState }) {
  const { counts, topics, status } = research;
  const { shown } = reportOf(research);
  const numbers = [
    count(counts.searches, "search", "searches"),
    `${count(counts.pages, "page")} read`,
    `${count(counts.facts, "fact")} found`,
  ];
  return (
    <header>
      <h1 className="t-page">Research</h1>
      <p className="t-lead mt-2 max-w-[780px] font-[500] text-pretty text-ink-soft">{leadOf()}</p>
      <ul className="t-small mt-3 flex flex-wrap gap-x-4 gap-y-0.5 text-ink-soft">
        {numbers.map((text) => {
          const [n, ...words] = text.split(" ");
          return (
            <li key={words.join(" ")}>
              <span className="tabular font-[640] text-ink">{n}</span> {words.join(" ")}
            </li>
          );
        })}
      </ul>
    </header>
  );

  function leadOf(): string {
    if (status === "running")
      return `We are checking ${count(topics.length, "topic")} on the web, so your plan rests on what really works.`;
    const start =
      status === "partial"
        ? "You stopped early. What we had found by then is kept."
        : "What the web says about apps like yours.";
    if (shown === 0) return start;
    if (shown >= counts.facts) return `${start} Everything we found is below.`;
    return `${start} The ${shown === 1 ? "one that matters" : `${shown} that matter`} most for your app ${shown === 1 ? "is" : "are"} below.`;
  }
}
