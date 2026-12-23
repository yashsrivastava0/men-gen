import { BookOpen, CircleCheck, CircleHelp, Flag, Info, ListChecks, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { ResearchEvent, ResearchEventKind } from "~/demo/types";
import type { ResearchProgress } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Bar, Chip, formatClock, ui } from "./bits";

const ICON: Record<ResearchEventKind, typeof Search> = {
  plan: ListChecks,
  search: Search,
  read: BookOpen,
  finding: CircleCheck,
  confirm: CircleHelp,
  done: Flag,
};
const VERB: Record<ResearchEventKind, string> = {
  plan: "Plan",
  search: "Searching",
  read: "Reading",
  finding: "Found",
  confirm: "Please confirm",
  done: "Done",
};

/** Research after Gate 1: the plan, a live feed, coverage, then "What we found". */
export function ResearchView({
  progress,
  elapsed,
  running,
  skipped,
  choices,
  onSkip,
}: {
  progress: ResearchProgress;
  elapsed: number;
  running: boolean;
  skipped: boolean;
  choices: Record<string, string>;
  onSkip: () => void;
}) {
  const finished = !running;
  const feed = [...progress.shown].reverse().filter(({ event }) => event.kind !== "plan");
  return (
    <article
      aria-label="Research"
      className="mx-auto flex w-full max-w-[780px] flex-col gap-6 px-5 py-6 sm:px-9 sm:py-8"
    >
      <header className="flex flex-col gap-3">
        <p className={ui.eyebrow}>Research</p>
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="text-[22px] sm:text-[28px] leading-[1.1] font-[700] tracking-[-0.03em] text-balance">
            {finished ? "What we found" : "Researching your idea"}
          </h2>
          {running && (
            <button type="button" className={cn(ui.ghost, "ml-auto")} onClick={onSkip}>
              Skip research
            </button>
          )}
        </div>
        <p className="flex items-start gap-2 rounded-xl border border-[var(--hairline)] bg-[var(--field)] px-3 py-2 text-[13px] leading-snug text-[var(--ink-soft)] text-pretty">
          <Info className="mt-px h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span>
            Example research: no live web search in this demo. The real product reads public sources and
            checks each finding against them.
          </span>
        </p>
      </header>

      <section aria-label="Coverage" className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px]">
          <span className="font-[640]">Coverage {Math.round(progress.coverage * 100)}%</span>
          <span className="tabular text-[var(--ink-soft)]">
            {progress.searches} {progress.searches === 1 ? "search" : "searches"} · {progress.reads}{" "}
            {progress.reads === 1 ? "page" : "pages"} read · {progress.findings.length}{" "}
            {progress.findings.length === 1 ? "finding" : "findings"}
          </span>
          <span className="tabular ml-auto text-[var(--ink-faint)]">
            {formatClock(elapsed)} {running ? `of about ${formatClock(progress.duration)}` : ""}
          </span>
        </div>
        <Bar value={progress.coverage} label="Research coverage" />
        {skipped && (
          <p className="text-[13px] text-[var(--ink-soft)] text-pretty">
            Skipped: the plan uses typical choices for the rest.
          </p>
        )}
      </section>

      {progress.checks.length > 0 && (
        <section aria-labelledby="research-plan" className="flex flex-col gap-2">
          <h3 id="research-plan" className="text-[15px] font-[680] text-balance">
            The plan: {progress.checks.length} checks
          </h3>
          <ul className="flex flex-wrap gap-2">
            {progress.checks.map((c, i) => (
              <li
                key={c}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] px-3 py-1.5 text-[13px] font-[560]",
                  finished && !skipped ? "bg-ok/12" : "bg-[var(--field)]",
                )}
              >
                <span className="tabular text-[var(--ink-faint)]">{i + 1}</span> {c}
              </li>
            ))}
          </ul>
        </section>
      )}

      {finished && (
        <section aria-labelledby="research-found" className="flex flex-col gap-3">
          <h3 id="research-found" className="text-[15px] font-[680] text-balance">
            Findings
          </h3>
          {progress.findings.length === 0 && (
            <p className="text-[15px] text-[var(--ink-soft)] text-pretty">
              Nothing was found before research was skipped.
            </p>
          )}
          <ul className="flex flex-col gap-2">
            {progress.findings.map((f) => (
              <li key={f.at} className={cn(ui.card, "flex gap-3 px-4 py-3")}>
                <CircleCheck className="mt-0.5 h-[18px] w-[18px] shrink-0 text-ok" strokeWidth={2.2} />
                <div>
                  <p className="text-[15px] leading-snug text-pretty">{f.text}</p>
                  {f.source && (
                    <p className="mt-1 text-[13px] text-[var(--ink-faint)] text-pretty">{f.source}</p>
                  )}
                </div>
              </li>
            ))}
            {progress.confirms.map(({ index, event }) => (
              <li key={event.at} className={cn(ui.attention, "flex gap-3 rounded-[18px] px-4 py-3")}>
                <CircleHelp className="mt-0.5 h-[18px] w-[18px] shrink-0" strokeWidth={2.2} />
                <div>
                  <p className="text-[15px] leading-snug text-pretty">{event.text}</p>
                  <p className="mt-1.5">
                    {choices[String(index)] ? (
                      <Chip tone="ok">You chose: {choices[String(index)]}</Chip>
                    ) : (
                      <Chip tone="assumed">Answer it in the chat</Chip>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="research-feed" className="flex flex-col gap-3">
        <h3 id="research-feed" className="text-[15px] font-[680] text-balance">
          {finished ? "How we got there" : "Live"}
        </h3>
        <ol
          className="relative flex flex-col gap-1 border-l border-[var(--hairline)] pl-5"
          aria-live="polite"
        >
          {running && (
            <li className="flex items-center gap-2 py-2 text-[13px] text-[var(--ink-faint)]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-sky" /> Working…
            </li>
          )}
          <AnimatePresence initial={false}>
            {feed.map(({ event }) => (
              <motion.li
                key={event.at}
                layout="position"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 28 }}
              >
                <FeedItem event={event} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </section>
    </article>
  );
}

function FeedItem({ event }: { event: ResearchEvent }) {
  const Icon = ICON[event.kind];
  return (
    <div className="relative flex gap-3 py-2">
      <span className="absolute top-2.5 -left-[31px] grid h-5 w-5 place-items-center rounded-full border border-[var(--hairline)] bg-[var(--glass-strong)]">
        <Icon className="h-3 w-3" strokeWidth={2.4} />
      </span>
      <div className="min-w-0">
        <p className="text-[12px] font-[650] tracking-[0.04em] text-[var(--ink-faint)] uppercase">
          {VERB[event.kind]} <span className="tabular font-[520] normal-case">· {formatClock(event.at)}</span>
        </p>
        <p className="text-[15px] leading-snug text-pretty">{event.text}</p>
        {event.source && <p className="text-[13px] text-[var(--ink-faint)] text-pretty">{event.source}</p>}
      </div>
    </div>
  );
}
