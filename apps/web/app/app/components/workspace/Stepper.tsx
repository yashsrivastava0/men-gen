import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { STAGE_LABEL, type Stage } from "~/demo/projects";
import { STAGE_ORDER, stageIndex } from "~/demo/workspace";
import { cn } from "~/lib/cn";

const SPRING = { type: "spring", stiffness: 260, damping: 30 } as const;

/**
 * The five steps of a project across the top bar: Questions, Brief, Research, Plan, Handed off.
 * Full labels on wide screens, the current one only on tablets; below md the workspace shows
 * "Step 2 of 5 · Brief" under the project title instead. When a step finishes, its check pops in, the line to the next step fills and the highlight slides on.
 */
export function Stepper({ stage, className }: { stage: Stage; className?: string }) {
  const current = stageIndex(stage);
  return (
    <ol aria-label="Progress" className={cn("hidden items-center gap-1 md:flex", className)}>
      {STAGE_ORDER.map((s, i) => {
        const done = i < current || (s === "handoff" && current === i);
        const now = i === current;
        return (
          <li key={s} className="flex items-center gap-1" aria-current={now ? "step" : undefined}>
            {i > 0 && (
              <span
                aria-hidden="true"
                className="relative h-px w-3 overflow-hidden bg-[var(--hairline)] lg:w-5"
              >
                <span
                  className={cn(
                    "absolute inset-0 origin-left bg-[var(--ink-soft)] transition-transform duration-500 ease-[var(--ease-glide)]",
                    i <= current ? "scale-x-100" : "scale-x-0",
                  )}
                />
              </span>
            )}
            <span
              className={cn(
                "relative flex h-8 items-center gap-2 rounded-full pr-3 pl-1 text-[13px] font-[600] whitespace-nowrap transition-colors duration-300",
                now ? "text-[var(--ink)]" : "text-[var(--ink-soft)]",
                !now && "max-lg:pr-1",
              )}
            >
              {now && (
                <motion.span
                  layoutId="stepper-now"
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-[var(--glass-strong)] shadow-sm"
                  transition={SPRING}
                />
              )}
              <span
                className={cn(
                  "relative grid h-6 w-6 place-items-center rounded-full text-[12px] font-[700] transition-colors duration-300",
                  done && "bg-ok text-white",
                  now && !done && "bg-[var(--ink)] text-[var(--glass-strong)]",
                  !done && !now && "border border-[var(--hairline)] text-[var(--ink-faint)]",
                )}
              >
                <AnimatePresence initial={false} mode="popLayout">
                  {done ? (
                    <motion.span
                      key="done"
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 22 }}
                      className="grid place-items-center"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </motion.span>
                  ) : (
                    <motion.span key="n" exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.15 } }}>
                      {i + 1}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span className={cn("relative", !now && "max-lg:sr-only")}>{STAGE_LABEL[s]}</span>
              {done && <span className="sr-only">(done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
