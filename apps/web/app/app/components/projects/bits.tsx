import { Check, CircleAlert } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useEffect, useRef } from "react";
import { warmStudio } from "~/components/studio/load";
import { cn } from "~/lib/cn";
import type { SavedProject } from "~/session/projects";
import { lastMove, nameOf } from "~/session/standing";
import type { ProjectSummary } from "~/session/status";
import { STEPS } from "~/session/types";
import { count, SIZES, STEP_LABEL } from "~/session/wording";
import { timeAgo } from "./format";
import { pictureOf } from "./picture";

/** The project's own colour for everything inside. */
export const toneOf = (p: SavedProject, s: ProjectSummary) => ({
  "data-tone": "",
  style: { "--tone": pictureOf(p, s).model.accent } as CSSProperties,
});

/** On a project's card: whoever points at it, touches it or reaches it by keyboard finds its page fetched. */
export const POINTED = { onPointerEnter: warmStudio, onFocus: warmStudio };

/** "Your plan is waiting for you" is too long for a phone's card; it ends at "waiting" there, and is read aloud whole. */
export function WaitingLine({ line }: { line: string }) {
  const short = line.replace(/ for you$/, "");
  if (short === line) return line;
  return (
    <>
      {short}
      <span className="max-sm:sr-only"> for you</span>
    </>
  );
}

/** Whose turn it is: a full dot (yours), a dot at work (ours), a tick (finished). */
export function TurnMark({ summary, className }: { summary: ProjectSummary; className?: string }) {
  if (summary.failed)
    return <CircleAlert className={cn("h-4 w-4 shrink-0 text-bad-ink", className)} aria-hidden="true" />;
  if (summary.turn === "done")
    return (
      <Check
        className={cn("h-4 w-4 shrink-0 text-tone-ink", className)}
        strokeWidth={2.8}
        aria-hidden="true"
      />
    );
  return (
    <span aria-hidden="true" className={cn("relative grid h-4 w-4 shrink-0 place-items-center", className)}>
      {summary.turn === "mobigen" && (
        <span className="absolute h-3.5 w-3.5 animate-ping rounded-full bg-tone opacity-30" />
      )}
      <span className="h-2 w-2 rounded-full bg-tone" />
    </span>
  );
}

/** The five steps as five short bars, and in words where it stands. */
export function StepBars({ summary, className }: { summary: ProjectSummary; className?: string }) {
  const at = STEPS.indexOf(summary.step);
  const over = summary.turn === "done";
  return (
    <div className={cn("t-small flex items-center gap-3 text-ink-soft", className)}>
      <span aria-hidden="true" className="flex gap-1">
        {STEPS.map((step, i) => (
          <span
            key={step}
            className={cn(
              "h-1 w-6 rounded-full",
              i < at || over ? "bg-tone" : i === at ? "bg-tone-rim opacity-60" : "bg-line-strong opacity-60",
            )}
          />
        ))}
      </span>
      {STEP_LABEL[summary.step]}, step {at + 1} of {STEPS.length}
    </div>
  );
}

/** "Small, 13 screens" or "Large, 107 screens first, 25 later", as far as it is known. */
export function sizeText(s: ProjectSummary): string {
  const parts = [
    s.size && SIZES[s.size].label,
    s.screens && `${count(s.screens, "screen")}${s.later ? " first" : ""}`,
    s.later && `${s.later} later`,
  ];
  return parts.filter(Boolean).join(", ");
}

/** "Small, 13 screens · 24 minutes ago", and whether a recorded example plays in it. */
export function Facts({
  project,
  summary,
  now,
  brief,
  className,
}: {
  project: SavedProject;
  summary: ProjectSummary;
  now: number;
  /** Without the time where there is little room. */
  brief?: boolean;
  className?: string;
}) {
  const facts = [
    { text: sizeText(summary) },
    { text: timeAgo(lastMove(project, now), now), when: true },
    { text: project.source === "example" && !project.seeded ? "example" : "" },
  ].filter((fact) => fact.text);
  // each fact brings the dot before it; at the start of a line the dot is outside the edge and cut off
  return (
    <p className={cn("t-small overflow-hidden text-ink-faint", className)}>
      <span className="-ml-3 flex flex-wrap">
        {facts.map((fact) => (
          <span
            key={fact.text}
            className={cn(
              "relative pl-3 before:absolute before:left-1 before:content-['·'/'']",
              brief && fact.when && "max-sm:hidden",
            )}
          >
            {fact.text}{" "}
          </span>
        ))}
      </span>
    </p>
  );
}

/** A project's name being changed in its place. Enter or leaving the field keeps it, Escape does not. */
export function NameField({
  project,
  onDone,
  className,
}: {
  project: SavedProject;
  /** With the new name, or with nothing when it stays as it was. */
  onDone: (name?: string) => void;
  className?: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const over = useRef(false);
  const old = nameOf(project);
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const done = (keep: boolean) => {
    if (over.current) return;
    over.current = true;
    const name = field.current?.value.trim().replace(/\s+/g, " ") ?? "";
    onDone(keep && name && name !== old ? name : undefined);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter") done(true);
    if (e.key === "Escape") done(false);
  };
  return (
    <input
      ref={field}
      defaultValue={old}
      maxLength={60}
      aria-label={`New name for ${old}`}
      onKeyDown={onKeyDown}
      onBlur={() => done(true)}
      className={cn(
        "relative z-20 w-full min-w-0 rounded-[8px] bg-row px-2 text-ink shadow-[inset_0_0_0_1.5px_var(--tone-fill)] outline-none",
        className,
      )}
    />
  );
}
