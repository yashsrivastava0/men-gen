import { STAGE_LABEL, type Stage } from "~/demo/projects";
import { cn } from "~/lib/cn";
import { STAGE_TONE } from "./format";

/** The stage of a project as a small pill with a coloured dot. */
export function StageChip({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[var(--hairline)] bg-[var(--field)] py-1 pr-2.5 pl-2 text-[12.5px] leading-none font-[620] text-[var(--ink)]",
        className,
      )}
    >
      <span
        className="h-2 w-2 rounded-full shadow-[0_0_0_2px_color-mix(in_oklab,currentColor_6%,transparent)]"
        style={{ background: STAGE_TONE[stage] }}
        aria-hidden="true"
      />
      {STAGE_LABEL[stage]}
    </span>
  );
}
