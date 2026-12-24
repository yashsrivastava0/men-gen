import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ExampleNote } from "~/components/brief/ExampleNote";
import { NarrowDock } from "~/components/brief/NarrowDock";
import { goTo } from "~/components/brief/Sections";
import type { Places } from "~/components/brief/travel";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { useStill } from "~/lib/media";
import { useSend, useStudio } from "~/session/session";
import { count } from "~/session/wording";
import { Before } from "./Before";
import { leadOf, listedIn } from "./board";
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
  // a plan that failed says itself whether it can be tried again
  const ready = useStudio(
    (s) => Boolean(s.research?.result) && !s.plan && !s.work && s.failure?.work !== "planning",
  );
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
  const ideas = useStudio((s) => s.research?.result?.ideas?.length ?? 0);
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
    left > 0 && !readOnly
      ? `${count(left, "choice")} for you`
      : total > 0
        ? `${count(total, "change")} from research`
        : "What apps like yours also have";
  return (
    <NarrowDock
      title={total + ideas === 0 ? null : title}
      list={<Changes bare />}
      open={open}
      onOpen={setOpen}
    >
      {children}
    </NarrowDock>
  );
}

export function Main() {
  const planned = useStudio((s) => s.research !== null);
  // empty until it is finished: while it runs each part listens for itself, not the whole page
  const report = useStudio((s) => (s.research?.result ? s.research : null));
  const scroller = useRef<HTMLElement>(null);
  const places = useRef<Places>(new Map());
  const still = useStill();
  // someone reading a topic when the research ends keeps it until they close it
  const [reading, setReading] = useState<string | null>(null);
  useEvidenceInView(scroller, report?.result ? listedIn(report.result) : undefined);
  const go = useCallback(
    (topicId: string) => {
      // a topic without findings has no part of its own: what we did not find is told at the end
      const own = `topic-${topicId}`;
      goTo(scroller.current, document.getElementById(own) ? own : "research-gaps", { still, gap: 104 });
    },
    [still],
  );
  return (
    <div className="flex h-full justify-center p-3 md:p-4">
      <Scroll
        ref={scroller}
        label="What we found"
        className="paper sheet h-full min-w-0 max-w-[1160px] flex-1"
      >
        <div className="research-doc">
          <div className="research-page">
            <header>
              <ExampleNote />
              <h1 className="t-page">Research</h1>
              {planned && <Lead />}
              {planned && <Counts />}
            </header>
            {planned && <Strip onGo={go} />}
            {!planned ? (
              <Before />
            ) : report?.result && reading === null ? (
              <ReportPage research={report} result={report.result} places={places} scroller={scroller} />
            ) : (
              <>
                <Now />
                <Cells places={places} open={reading} onOpen={setReading} />
              </>
            )}
          </div>
        </div>
      </Scroll>
    </div>
  );
}

function Lead() {
  const text = useStudio(
    (s) => s.research && leadOf(s.research, s.work?.kind === "researching" && !s.work.stopped),
  );
  return <p className="t-lead mt-2 max-w-[780px] font-[500] text-pretty text-ink-soft">{text}</p>;
}

function Counts() {
  const counts = useStudio((s) => s.research?.counts);
  if (!counts) return null;
  const numbers = [
    count(counts.searches, "search", "searches"),
    `${count(counts.pages, "page")} read`,
    `${count(counts.facts, "fact")} found`,
  ];
  return (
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
  );
}
