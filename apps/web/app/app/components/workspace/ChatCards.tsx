import { ArrowRight, Check, CircleCheckBig, FileCheck2, FileText, PencilLine, Search } from "lucide-react";
import { Link } from "react-router";
import type { Approval } from "~/demo/projects";
import type { ResearchEvent } from "~/demo/types";
import { DEFAULT_CHOICES, type ResearchProgress } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { Bar, Chip, formatClock, ui, VersionHash } from "./bits";

/** Gate 1 or Gate 2: approve exactly this version and hash, or ask for a change. */
export function GateCard({
  what,
  version,
  hash,
  assumed,
  onApprove,
  onChange,
  onOpen,
}: {
  what: "brief" | "plan";
  version: number;
  hash: string | null;
  /** Answers decided for the person (Brief only). */
  assumed?: number;
  onApprove: () => void;
  onChange: () => void;
  onOpen: () => void;
}) {
  const brief = what === "brief";
  return (
    <section
      aria-label={brief ? "Approve the Brief" : "Approve the plan"}
      className={cn(ui.card, "p-4 sm:p-5")}
    >
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[var(--glass-strong)] shadow-sm">
          <FileCheck2 className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-[680] tracking-[-0.015em] text-balance">
            {brief ? "Your Brief is ready to approve" : "Your plan is ready to approve"}
          </h3>
          <p className="mt-1 text-[13px] leading-snug text-[var(--ink-soft)] text-pretty">
            {brief
              ? "Approving locks this version. Research starts next; nothing is built yet."
              : "Approving sends exactly this version to the builder as APP_SPEC.md."}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <VersionHash version={version} hash={hash} />
            <button
              type="button"
              onClick={onOpen}
              className={cn(ui.link, "underline-offset-4 hover:underline")}
            >
              {brief ? "Read the Brief" : "Read the plan"}
            </button>
          </div>
        </div>
      </div>
      {brief && assumed ? (
        <p
          className={cn(
            ui.attention,
            "mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-[13px] leading-snug",
          )}
        >
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
          {assumed === 1 ? "1 answer was" : `${assumed} answers were`} decided for you. They are listed under
          "We assumed" in the Brief; check them before you approve.
        </p>
      ) : null}
      {/* side by side when they fit, else stacked at full width: never a ragged pair */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={cn(ui.coral, "min-w-fit flex-1")}
          onClick={onApprove}
          disabled={!hash}
        >
          <Check className="h-[18px] w-[18px]" strokeWidth={2.4} />
          {brief ? "Approve the Brief" : "Approve the plan"}
        </button>
        <button type="button" className={cn(ui.ghost, "h-11 min-w-fit flex-1")} onClick={onChange}>
          <PencilLine className="h-4 w-4" strokeWidth={2} /> Change something
        </button>
      </div>
    </section>
  );
}

/** The person's approval, as their own message. */
export function ApprovedBubble({ what, approval }: { what: "brief" | "plan"; approval: Approval }) {
  return (
    <div className="flex flex-col items-end gap-1">
      <p className="inline-flex items-center gap-2 font-[600]">
        <CircleCheckBig className="h-4 w-4" strokeWidth={2.2} />
        {what === "brief" ? "Approved the Brief" : "Approved the plan"}
      </p>
      <p className="tabular text-[13px] opacity-80">
        Version {approval.version} · <code className="font-mono">{approval.hash}</code>
      </p>
    </div>
  );
}

/** Research is running: a small status in the chat (the full feed is in the Research tab). */
export function ResearchLiveCard({
  progress,
  elapsed,
  onSkip,
  onOpen,
}: {
  progress: ResearchProgress;
  elapsed: number;
  onSkip: () => void;
  onOpen: () => void;
}) {
  const latest = progress.shown.at(-1)?.event;
  return (
    <section aria-label="Research in progress" className={cn(ui.card, "p-4")}>
      <div className="flex items-center gap-2 text-[15px] font-[640]">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-sky/14">
          <Search className="h-3.5 w-3.5" strokeWidth={2.4} />
        </span>
        Researching
        <span className="tabular ml-auto text-[13px] font-[560] text-[var(--ink-faint)]">
          {formatClock(elapsed)} of about {formatClock(progress.duration)}
        </span>
      </div>
      <p
        className="mt-2 line-clamp-2 min-h-[2.6em] text-[13px] leading-snug text-[var(--ink-soft)]"
        aria-live="polite"
      >
        {latest?.text}
      </p>
      <div className="mt-3">
        <Bar value={progress.coverage} label="Research coverage" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={ui.ghost} onClick={onOpen}>
          See the research
        </button>
        <button type="button" className={cn(ui.link, "ml-auto")} onClick={onSkip}>
          Skip research
        </button>
      </div>
    </section>
  );
}

/** Research is over: what it found, the item to confirm, and writing the plan. */
export function ResearchDoneCard({
  progress,
  elapsed,
  skipped,
  choices,
  active,
  onChoose,
  onWritePlan,
  onOpen,
}: {
  progress: ResearchProgress;
  elapsed: number;
  skipped: boolean;
  choices: Record<string, string>;
  active: boolean;
  onChoose: (index: number, choice: string) => void;
  onWritePlan: () => void;
  onOpen: () => void;
}) {
  const n = progress.findings.length;
  const summary = skipped
    ? `Research skipped at ${formatClock(elapsed)}. ${n} ${n === 1 ? "finding" : "findings"} so far; the plan uses typical choices for the rest.`
    : `Research is done: ${n} ${n === 1 ? "finding" : "findings"}${
        progress.confirms.length ? `, ${progress.confirms.length} to confirm` : ""
      }.`;

  if (!active) {
    return (
      <p className="text-[15px] leading-relaxed text-pretty">
        {summary}{" "}
        <button type="button" onClick={onOpen} className="font-[600] underline underline-offset-4">
          See what we found
        </button>
      </p>
    );
  }

  return (
    <section aria-label="Research done" className={cn(ui.card, "p-4 sm:p-5")}>
      <p className="text-[15px] leading-snug font-[620] text-pretty">{summary}</p>
      <button type="button" onClick={onOpen} className={cn(ui.link, "mt-1")}>
        See what we found
      </button>
      {progress.confirms.map(({ index, event }) => (
        <ConfirmItem
          key={index}
          event={event}
          chosen={choices[String(index)]}
          onChoose={(c) => onChoose(index, c)}
        />
      ))}
      <div className="mt-4 flex justify-end">
        <button type="button" className={cn(ui.coral, "pr-2")} onClick={onWritePlan}>
          Write the plan
          <span className="grid h-7 w-7 place-items-center rounded-full bg-white/25">
            <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
          </span>
        </button>
      </div>
    </section>
  );
}

function ConfirmItem({
  event,
  chosen,
  onChoose,
}: {
  event: ResearchEvent;
  chosen?: string;
  onChoose: (choice: string) => void;
}) {
  const options = event.choices?.length ? event.choices : [...DEFAULT_CHOICES];
  return (
    <fieldset className={cn(ui.attention, "mt-3 rounded-xl p-3")}>
      <legend className="sr-only">Please confirm</legend>
      <p className="flex items-start gap-2 text-[13px] leading-snug text-pretty">
        <Chip tone="assumed">Please confirm</Chip>
      </p>
      <p className="mt-1.5 text-[15px] leading-snug text-pretty">{event.text}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={chosen === c}
            onClick={() => onChoose(c)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-[600] transition-colors",
              chosen === c
                ? "border-[var(--ink)] bg-[var(--glass-strong)] shadow-[0_0_0_1px_var(--ink)]"
                : "border-[var(--hairline)] bg-[var(--field)] hover:border-[var(--ink-faint)]",
            )}
          >
            {chosen === c && <Check className="h-3.5 w-3.5" strokeWidth={2.8} />}
            {c}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** Gate 2 passed: the plan went to the builder. Never "your app is ready". */
export function HandoffCard({
  version,
  hash,
  onOpen,
}: {
  version: number;
  hash: string;
  onOpen: () => void;
}) {
  return (
    <section aria-label="Handed off" className={cn(ui.card, "p-4 sm:p-5")}>
      <p className="flex items-center gap-2 text-[15px] font-[680] tracking-[-0.015em] text-pretty">
        <CircleCheckBig className="h-5 w-5 text-ok" strokeWidth={2.2} />
        Plan approved and sent to the builder
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--hairline)] bg-[var(--glass-strong)] p-3 text-left transition-shadow hover:shadow-md"
      >
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--hairline)]">
          <FileText className="h-5 w-5" strokeWidth={1.9} />
        </span>
        <span className="min-w-0">
          <span className="block font-mono text-[15px] font-[600]">APP_SPEC.md</span>
          <VersionHash version={version} hash={hash} />
        </span>
      </button>
      <p className="mt-3 text-[13px] leading-snug text-[var(--ink-soft)] text-pretty">
        The builder works from this exact version. Your projects list shows it as handed off.{" "}
        <Link to="/app" className="font-[600] text-[var(--ink)] underline underline-offset-4">
          Back to your projects
        </Link>
      </p>
    </section>
  );
}
