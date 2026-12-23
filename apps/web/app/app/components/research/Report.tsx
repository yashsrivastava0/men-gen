import { MessageCircle } from "lucide-react";
import { type ReactNode, type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Places } from "~/components/brief/travel";
import { useArrivals } from "~/components/brief/useArrivals";
import { useDesk, usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { useCanSay } from "~/session/session";
import type { ResearchResult, ResearchState, Topic } from "~/session/types";
import { count, lengthText } from "~/session/wording";
import { behindSome, changesBehind, type NumberedChange, reportOf, type TopicFindings } from "./board";
import { Finding } from "./Finding";
import { TopicMark } from "./TopicMark";

/** What we found, topic by topic: what it is, one sentence, where it was read and how sure it is. */
export function ReportPage({
  research,
  result,
  places,
  scroller,
}: {
  research: ResearchState;
  result: ResearchResult;
  places: RefObject<Places>;
  scroller: RefObject<HTMLElement | null>;
}) {
  const page = useRef<HTMLDivElement>(null);
  const report = useMemo(() => reportOf(research), [research]);
  const numbers = useMemo(() => changesBehind(result.changes), [result.changes]);
  const named = useMemo(() => behindSome(result), [result]);
  // the board becomes a page: it is read from its beginning
  useLayoutEffect(() => {
    if (places.current.size > 0) scroller.current?.scrollTo({ top: 0 });
  }, [places, scroller]);
  useArrivals(page, scroller, places, null, { wait: 0.1, inView: true });

  const { counts } = research;
  const stopped = research.status === "partial";
  const foot = [
    counts.searches > 0 &&
      `We read ${count(counts.pages, "page")}${result.seconds > 0 && !stopped ? ` in ${lengthText(result.seconds)}` : ""}, after ${count(counts.searches, "search", "searches")}.`,
    report.setAside > 0 &&
      (stopped
        ? `${count(report.setAside, "finding")} we had not checked to the end ${report.setAside === 1 ? "is" : "are"} not here.`
        : `${count(report.setAside, "finding")} did not hold up when we checked, so ${report.setAside === 1 ? "it is" : "they are"} not here.`),
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div ref={page}>
      {report.read.map((t) => (
        <TopicPart key={t.topic.id} part={t} numbers={numbers} named={named} readAt={research.startedAt} />
      ))}
      {report.also.length > 0 && (
        <End id="also" title="Also answered">
          <Topics topics={report.also} />
          <p className="t-small mt-1.5 text-ink-faint">Nothing there stood out for your app.</p>
        </End>
      )}
      {result.conflicts.length > 0 && (
        <End
          id="conflicts"
          title={
            result.conflicts.length === 1
              ? "The web and your Brief disagree"
              : "Where the web and your Brief disagree"
          }
        >
          <ul className="space-y-3">
            {result.conflicts.map((c) => (
              <Conflict key={c.id} text={c.text} />
            ))}
          </ul>
          <p className="t-small mt-2 text-ink-faint">Your approved Brief stays as it is.</p>
        </End>
      )}
      {result.gaps.length + report.nothing.length > 0 && (
        <End id="gaps" title="What we did not find">
          {result.gaps.length > 0 ? (
            <ul className="space-y-2">
              {result.gaps.map((g) => (
                <li key={g.id} className="t-body text-pretty break-words text-ink-soft">
                  {g.text}
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="t-body mb-2.5 text-ink-soft">Nothing we could rely on about these:</p>
              <Topics topics={report.nothing} />
            </>
          )}
        </End>
      )}
      {report.dropped.length > 0 && (
        <End id="dropped" title="Not checked">
          <p className="t-body text-ink-soft">
            You stopped before we were done with these. The plan follows your Brief there.
          </p>
          <Topics topics={report.dropped} className="mt-2.5" />
        </End>
      )}
      {foot && (
        <p data-arrive="" className="t-small mt-9 border-t border-line pt-4 text-pretty text-ink-faint">
          {foot}
        </p>
      )}
    </div>
  );
}

/** More findings than this in one topic are folded, except those that change something. */
const FIRST = 6;

function TopicPart({
  part: { topic, facts },
  numbers,
  named,
  readAt,
}: {
  part: TopicFindings;
  numbers: ReadonlyMap<string, NumberedChange[]>;
  named: ReadonlySet<string>;
  readAt: number;
}) {
  const [all, setAll] = useState(false);
  const first = Math.max(FIRST, facts.filter((f) => named.has(f.id)).length);
  // one more line is shorter than a button that hides it
  const shown = all || facts.length <= first + 1 ? facts : facts.slice(0, first);
  return (
    <section id={`topic-${topic.id}`} aria-labelledby={`topic-${topic.id}-name`} className="research-topic">
      <div data-arrive="" className="research-topic-name">
        <h2 id={`topic-${topic.id}-name`} className="t-head text-pretty @min-[800px]/board:text-[15px]">
          {topic.label}
        </h2>
        {topic.state === "partly" && (
          <p className="t-small mt-0.5 flex items-center gap-1.5 text-ink-faint">
            <TopicMark state="partly" className="h-3.5 w-3.5" />
            {topic.needed > 1 ? `${topic.filled} of ${topic.needed} questions answered` : "Partly answered"}
          </p>
        )}
      </div>
      <div className="min-w-0">
        <ul>
          {shown.map((f) => (
            <Finding key={f.id} fact={f} changes={numbers.get(f.id)} readAt={readAt} />
          ))}
        </ul>
        {shown.length < facts.length && (
          <button
            type="button"
            onClick={() => setAll(true)}
            className="t-small min-h-8 rounded-full font-[620] text-tone-ink hover:underline max-md:min-h-11"
          >
            Show {facts.length - shown.length} more
          </button>
        )}
      </div>
    </section>
  );
}

const End = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={`research-${id}`} data-arrive="" className="research-end">
    <h2 id={`research-${id}`} className="t-lead mb-2">
      {title}
    </h2>
    <div className="max-w-[68ch]">{children}</div>
  </section>
);

function Conflict({ text }: { text: string }) {
  const { readOnly } = usePage();
  const canSay = useCanSay();
  return (
    <li className="rounded-[14px] bg-warn-tint px-4 py-3">
      <p className="t-body text-pretty break-words">{text}</p>
      {!readOnly && canSay && (
        <Button
          size="sm"
          look="quiet"
          className="mt-1 -ml-3 max-md:h-11"
          onClick={() => useDesk.getState().ask(text)}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask about this
        </Button>
      )}
    </li>
  );
}

const Topics = ({ topics, className = "" }: { topics: readonly Topic[]; className?: string }) => (
  <ul
    className={`flex flex-col gap-x-5 gap-y-1.5 @min-[560px]/board:flex-row @min-[560px]/board:flex-wrap ${className}`}
  >
    {topics.map((t) => (
      <li
        key={t.id}
        id={`topic-${t.id}`}
        className="t-small flex items-center gap-2 scroll-mt-28 text-ink-soft"
      >
        <TopicMark state={t.state} className="h-3.5 w-3.5" />
        {t.label}
      </li>
    ))}
  </ul>
);
