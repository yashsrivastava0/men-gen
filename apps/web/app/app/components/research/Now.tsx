import { ListChecks, Search } from "lucide-react";
import type { Activity, Topic } from "~/session/types";
import { siteName } from "./board";
import { SiteMark } from "./Site";

const DOING: Record<Activity["kind"], string> = {
  search: "Searching",
  read: "Reading",
  check: "Checking",
};

/**
 * What is being done this moment: the question being looked up or the page being read, and the topic it is
 * for. It always has the same height, so nothing under it moves.
 */
export function Now({
  now,
  topics,
  working,
}: {
  now: Activity | null;
  topics: readonly Topic[];
  /** False when it stands still: after a stop or a problem, which the left side explains. */
  working: boolean;
}) {
  const topic = topics.find((t) => t.id === now?.topicId);
  const site = siteName(now?.site);
  if (!working || !now)
    return (
      <div id="research-now" className="research-now">
        <span className="t-body text-ink-soft">
          {working ? `${topics[0]?.label ?? "The first topic"} comes first.` : "Not checking at the moment."}
        </span>
      </div>
    );
  return (
    <div id="research-now" className="research-now">
      {/* the words change often: a new line fades in where the old one was */}
      <div key={`${now.kind} ${now.text}`} className="research-swap flex min-w-0 flex-1 items-center gap-3.5">
        {now.kind === "read" ? (
          <SiteMark site={now.site} className="h-10 w-10 rounded-[11px] text-[18px]" />
        ) : (
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-row text-tone-ink shadow-[inset_0_0_0_1px_var(--paper-line)]">
            {now.kind === "search" ? (
              <Search className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ListChecks className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="t-small truncate text-ink-soft">
            {DOING[now.kind]}
            {site && <span className="font-[600] text-ink"> {site}</span>}
            {topic && <span className="text-ink-faint"> for “{topic.label}”</span>}
          </p>
          <p className="t-lead truncate font-[560]">{now.text}</p>
        </div>
      </div>
    </div>
  );
}
