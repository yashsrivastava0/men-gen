import { ChevronDown } from "lucide-react";
import { memo, useState } from "react";
import { Pop, Tip } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import type { Topic, TopicState } from "~/session/types";
import { count, TOPIC_LABEL } from "~/session/wording";
import { answered, tally } from "./board";
import { TopicMark } from "./TopicMark";
import { useTopics } from "./useTopics";

const LEGEND: Record<TopicState, string> = {
  covered: "answered",
  partly: "partly",
  not_found: "nothing found",
  dropped: "not checked",
  checking: "being checked",
  waiting: "to come",
};

/**
 * The state of everything in one line: a piece for each topic, as full as the topic is answered. It stays
 * on top while the page scrolls and is the way to a topic: a piece with the mouse, the list for everyone.
 */
export function Strip({ onGo }: { onGo: (topicId: string) => void }) {
  const topics = useTopics();
  const [open, setOpen] = useState(false);
  const how = (...states: TopicState[]) => topics.filter((t) => states.includes(t.state)).length;
  const left = how("waiting", "checking");
  const [covered, partly] = [how("covered"), how("partly")];
  // the person stopped before there were any
  if (topics.length === 0) return null;
  return (
    <div className="research-strip">
      <div aria-hidden="true" className="flex h-6 items-center gap-[3px] max-md:pointer-events-none">
        {topics.map((t) => (
          <Bit key={t.id} topic={t} onGo={onGo} />
        ))}
      </div>
      <div className="flex items-center justify-between gap-3">
        {/* a narrow sheet has room for one line that never wraps */}
        <p className="t-small text-ink-soft @min-[560px]/board:hidden">
          <span className="tabular font-[640] text-ink">{left > 0 ? topics.length - left : covered}</span> of{" "}
          {topics.length} {left > 0 ? "done" : "answered"}
          {left === 0 && partly > 0 && (
            <>
              , <span className="tabular font-[640] text-ink">{partly}</span> partly
            </>
          )}
        </p>
        <ul className="t-small hidden min-w-0 flex-wrap gap-x-4 text-ink-soft @min-[560px]/board:flex">
          {tally(topics).map(({ state, topics: n }) => (
            <li key={state} className="flex items-center gap-1.5">
              <TopicMark state={state} className="h-3.5 w-3.5" />
              <span>
                <span className="tabular font-[640] text-ink">{n}</span> {LEGEND[state]}
              </span>
            </li>
          ))}
        </ul>
        <Pop
          open={open}
          onOpenChange={setOpen}
          align="end"
          title="(Topics)"
          className="scrollbar-soft max-h-[min(440px,60dvh)] overflow-y-auto p-1.5"
          trigger={
            <button
              type="button"
              className="t-small -mr-2.5 flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 font-[600] text-ink-soft hover:bg-hover hover:text-ink max-md:h-11"
            >
              {count(topics.length, "topic")} <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          }
        >
          <TopicList
            topics={topics}
            onGo={(id) => {
              setOpen(false);
              onGo(id);
            }}
          />
        </Pop>
      </div>
    </div>
  );
}

/** The piece of one topic; drawn again only when that topic changes. */
const Bit = memo(function Bit({ topic: t, onGo }: { topic: Topic; onGo: (topicId: string) => void }) {
  return (
    <Tip text={`${t.label}: ${TOPIC_LABEL[t.state].toLowerCase()}`}>
      <button
        type="button"
        tabIndex={-1}
        className="group/bit h-full min-w-0 flex-1"
        onClick={() => onGo(t.id)}
      >
        <span
          className={cn(
            "relative block h-2 overflow-hidden rounded-[3px] transition-[transform,background-color] duration-200 group-hover/bit:scale-y-150",
            t.state === "not_found" || t.state === "dropped"
              ? "shadow-[inset_0_0_0_1px_var(--paper-line-strong)]"
              : "bg-line-strong",
            t.state === "checking" && "bg-tone-rim",
          )}
        >
          <span
            className="absolute inset-0 origin-left bg-tone transition-transform duration-500 ease-glide"
            style={{ transform: `scaleX(${answered(t)})` }}
          />
        </span>
      </button>
    </Tip>
  );
});

function TopicList({ topics, onGo }: { topics: readonly Topic[]; onGo: (topicId: string) => void }) {
  return (
    <ul>
      {topics.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onGo(t.id)}
            className="t-small flex min-h-9 w-full items-center gap-2.5 rounded-[10px] px-2.5 py-1 text-left hover:bg-hover max-md:min-h-11"
          >
            <TopicMark state={t.state} />
            <span className="min-w-0 flex-1 font-[540] text-ink">{t.label}</span>
            <span className="shrink-0 text-ink-faint">{TOPIC_LABEL[t.state]}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
