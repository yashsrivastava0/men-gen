import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { IconButton } from "~/components/ui/Button";
import { whenText } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useProjects } from "~/session/projects";
import { useSession } from "~/session/session";
import { awayText, sinceLine } from "~/session/since";

/** Shorter than this nobody was away. */
const AWAY = 60_000;

interface Visit {
  /** The last event they had seen, and when they left. */
  seen: { seq: number; at: number };
  /** When they came back. */
  now: number;
}

/**
 * Where the person was when they came back: when the page is opened, and when its tab is looked at again.
 * Their place is saved when they leave (useSaveSeen).
 */
function useVisit(): [Visit | null, () => void] {
  const { id } = useSession();
  const read = (): Visit | null => {
    const seen = useProjects.getState().projects[id]?.seen;
    const now = Date.now();
    return seen && seen.seq > 0 && now - seen.at >= AWAY ? { seen, now } : null;
  };
  const [visit, setVisit] = useState(read);
  useEffect(() => {
    const onShow = () => {
      // away for a moment only: what is already there stays
      if (!document.hidden) setVisit((old) => read() ?? old);
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  });
  return [visit, () => setVisit(null)];
}

/** For someone who comes back: what happened meanwhile, until they close it. `line`: in one line, on a phone. */
export function Since({ line, className }: { line?: boolean; className?: string }) {
  const session = useSession();
  const [visit, close] = useVisit();
  const lines = useMemo(
    () =>
      visit
        ? session.notable
            .filter((e) => e.seq > visit.seen.seq && e.at <= visit.now)
            .map((e) => ({ seq: e.seq, at: e.at, text: sinceLine(e) ?? "" }))
        : [],
    [visit, session],
  );
  const last = lines.at(-1);
  if (!visit || !last) return null;
  const title = `Since you left, ${awayText(visit.now - visit.seen.at)} ago`;
  const shut = (
    <IconButton label="Close" size={28} tip={false} onClick={close}>
      <X className="h-4 w-4" />
    </IconButton>
  );
  if (line)
    return (
      <section
        aria-label="Since you left"
        className={cn("flex shrink-0 items-center gap-3 bg-tone-tint py-2.5 pr-3 pl-5", className)}
      >
        <div className="min-w-0 flex-1">
          <h2 className="t-small text-tone-ink">{title}</h2>
          <p className="t-label text-pretty">{last.text}</p>
        </div>
        {shut}
      </section>
    );
  return (
    <section
      aria-label="Since you left"
      data-note=""
      className={cn("rounded-[16px] bg-tone-tint px-4 pt-3 pb-3.5", className)}
    >
      <div className="flex items-center gap-2">
        <h2 className="t-label flex-1 text-tone-ink">{title}</h2>
        {shut}
      </div>
      <ul className="t-body mt-1 space-y-1">
        {lines.map((l) => (
          <li key={l.seq} className="flex gap-3">
            <span className="tabular shrink-0 text-ink-faint">{whenText(l.at, visit.now)}</span>
            {l.text}
          </li>
        ))}
      </ul>
    </section>
  );
}
