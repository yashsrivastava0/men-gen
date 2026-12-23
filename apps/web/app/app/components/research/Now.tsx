import { ListChecks, Search } from "lucide-react";
import { useStudio } from "~/session/session";
import type { Activity } from "~/session/types";
import { siteName } from "./board";
import { SiteMark } from "./Site";

const DOING: Record<Activity["kind"], string> = {
  search: "Searching",
  read: "Reading",
  check: "Checking",
};

/**
 * What is being done this moment: the question being looked up or the page being read, and the topic it is
 * for. It always has the same height, so nothing under it moves. It changes many times a second, so it
 * listens for itself and the page around it does not have to.
 */
export function Now() {
  const now = useStudio((s) => s.research?.now ?? null);
  const first = useStudio((s) => s.research?.topics[0]?.label);
  const topic = useStudio((s) => s.research?.topics.find((t) => t.id === s.research?.now?.topicId)?.label);
  // it stands still after a stop or a problem, which the left side explains
  const working = useStudio((s) => s.work?.kind === "researching" && !s.work.stopped);
  const site = siteName(now?.site);
  if (!working || !now)
    return (
      <div id="research-now" className="research-now">
        <span className="t-body text-ink-soft">
          {working ? `${first ?? "The first topic"} comes first.` : "Not checking at the moment."}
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
            {topic && ` for “${topic}”`}
          </p>
          <p className="t-lead truncate font-[560]">{now.text}</p>
        </div>
      </div>
    </div>
  );
}
