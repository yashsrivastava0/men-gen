import { type ReactNode, type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import { type Places, rememberPlaces, travel } from "~/components/brief/travel";
import { Pop } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import type { ResearchState } from "~/session/types";
import { count, TOPIC_LABEL } from "~/session/wording";
import { byTopic, type TopicFindings } from "./board";
import { Finding } from "./Finding";
import { TopicMark } from "./TopicMark";

/** With more topics than this a cell only has room for its name. */
const MANY = 24;

/**
 * The board while the research runs: one cell of fixed size for every topic, all there from the start, so
 * nothing moves under the reader's eyes. A finding drops from the page being read into its topic.
 */
export function Cells({
  research,
  places,
  open,
  onOpen,
}: {
  research: ResearchState;
  /** Where the findings lay when the research ended; they travel into the report from there. */
  places: RefObject<Places>;
  open: string | null;
  onOpen: (topicId: string | null) => void;
}) {
  const cells = useMemo(() => byTopic(research), [research]);
  const board = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const root = board.current;
    return () => rememberPlaces(root, places.current);
  }, [places]);
  return (
    <ul ref={board} data-many={cells.length > MANY || undefined} className="research-cells">
      {cells.map((c) => (
        <Cell
          key={c.topic.id}
          cell={c}
          readAt={research.startedAt}
          now={research.now?.topicId === c.topic.id}
          open={open === c.topic.id}
          onOpen={(on) => onOpen(on ? c.topic.id : null)}
        />
      ))}
    </ul>
  );
}

function Cell({
  cell: { topic, facts },
  readAt,
  now,
  open,
  onOpen,
}: {
  cell: TopicFindings;
  readAt: number;
  now: boolean;
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const last = facts.at(-1);
  // what was here already when the page opened does not drop in again
  const atFirst = useRef(last?.id);
  const inside = (
    <>
      <span className="flex items-start gap-2">
        <span className="t-label line-clamp-2 min-w-0 flex-1 text-pretty">{topic.label}</span>
        <TopicMark state={topic.state} className="mt-0.5" />
      </span>
      {last ? (
        <span className="research-latest">
          <Dropped key={last.id} id={last.id} drops={last.id !== atFirst.current}>
            <span className={cn("line-clamp-2", last.state === "checking" && "text-ink-faint")}>
              {last.label}
            </span>
          </Dropped>
          {facts.length > 1 && <span className="tabular shrink-0 text-ink-faint">+{facts.length - 1}</span>}
        </span>
      ) : (
        <span className="research-latest text-ink-faint">{TOPIC_LABEL[topic.state]}</span>
      )}
    </>
  );
  return (
    <li
      id={`topic-${topic.id}`}
      data-now={now || undefined}
      data-state={topic.state}
      className="research-cell"
    >
      {facts.length > 0 ? (
        <Pop
          open={open}
          onOpenChange={onOpen}
          title={topic.label}
          className="scrollbar-soft max-h-[min(420px,56dvh)] w-[min(400px,calc(100vw-24px))] overflow-y-auto"
          trigger={
            <button type="button" aria-label={`${topic.label}: ${count(facts.length, "finding")} so far`}>
              {inside}
            </button>
          }
        >
          <ul className="-my-1">
            {facts.map((f) => (
              <Finding key={f.id} fact={f} readAt={readAt} />
            ))}
          </ul>
        </Pop>
      ) : (
        <div>{inside}</div>
      )}
    </li>
  );
}

/** A finding on its way from the page being read into its topic. */
function Dropped({ id, drops, children }: { id: string; drops: boolean; children: ReactNode }) {
  const slip = useRef<HTMLSpanElement>(null);
  const still = useStill();
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when it arrives, not when a setting changes
  useLayoutEffect(() => {
    const from = document.getElementById("research-now")?.getBoundingClientRect();
    if (drops && slip.current && from && !still) travel(slip.current, from, { seconds: 0.5, lifted: true });
  }, []);
  return (
    <span ref={slip} data-line={`fact-${id}`} className="research-slip min-w-0 flex-1">
      {children}
    </span>
  );
}
