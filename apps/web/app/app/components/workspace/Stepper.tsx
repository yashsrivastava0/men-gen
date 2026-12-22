import { Check } from "lucide-react";
import { STAGE_LABEL, type Stage } from "~/demo/projects";
import { STAGE_ORDER, stageIndex } from "~/demo/workspace";
import { cn } from "~/lib/cn";

/**
 * The five steps of a project across the top bar: Questions, Brief, Research, Plan, Handed off.
 * Full labels on wide screens, the current one only on tablets, "Step 2 of 5" on phones.
 */
export function Stepper({ stage, className }: { stage: Stage; className?: string }) {
  const current = stageIndex(stage);
  return (
    <>
      <ol aria-label="Progress" className={cn("hidden items-center gap-1 md:flex", className)}>
        {STAGE_ORDER.map((s, i) => {
          const done = i < current || (s === "handoff" && current === i);
          const now = i === current;
          return (
            <li key={s} className="flex items-center gap-1" aria-current={now ? "step" : undefined}>
              {i > 0 && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-px w-3 lg:w-5",
                    i <= current ? "bg-[var(--ink-soft)]" : "bg-[var(--hairline)]",
                  )}
                />
              )}
              <span
                className={cn(
                  "flex h-8 items-center gap-2 rounded-full pr-3 pl-1 text-[13px] font-[600] whitespace-nowrap transition-colors",
                  now ? "bg-[var(--glass-strong)] text-[var(--ink)] shadow-sm" : "text-[var(--ink-soft)]",
                  !now && "max-lg:pr-1",
                )}
              >
                <span
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full text-[11.5px] font-[700]",
                    done && "bg-ok text-white",
                    now && !done && "bg-[var(--ink)] text-[var(--glass-strong)]",
                    !done && !now && "border border-[var(--hairline)] text-[var(--ink-faint)]",
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className={cn(!now && "max-lg:sr-only")}>{STAGE_LABEL[s]}</span>
                {done && <span className="sr-only">(done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="glass-thin shrink-0 rounded-full bg-[var(--field)] px-3 py-1 text-[12.5px] font-[620] whitespace-nowrap md:hidden">
        <span className="tabular text-[var(--ink-soft)]">
          {current + 1}/{STAGE_ORDER.length}
        </span>{" "}
        {STAGE_LABEL[stage]}
      </p>
    </>
  );
}
