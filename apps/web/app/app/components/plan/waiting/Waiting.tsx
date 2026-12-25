import { Check } from "lucide-react";
import { usePage } from "~/components/studio/desk";
import { PhoneSlot } from "~/components/studio/phone";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import { PLAN_PHASES, type PlanPhase } from "~/session/types";
import { PLAN_PHASE_TEXT } from "~/session/wording";

/**
 * Before the areas and screens are decided there is nothing to draw but the app as it was so far: its phone
 * stands on the sheet, beside what is being done. Then it becomes one of the screens on the map.
 */
export function Waiting({ phase }: { phase: PlanPhase }) {
  const { narrow } = usePage();
  const working = useStudio((s) => s.work?.kind === "planning" && !s.work.stopped);
  const now = PLAN_PHASES.indexOf(phase);
  // said by a run that writes a build book: its screens come all together, at the end
  const doing = useStudio((s) => s.plan?.doing);
  return (
    <div className="paper sheet flex h-full items-center justify-center gap-[clamp(28px,6%,84px)] overflow-hidden px-6 py-5">
      <PhoneSlot tilt className={narrow ? "my-auto h-[88%] shrink-0" : "h-[min(620px,92%)] shrink-0"} />
      <div className="min-w-0 max-w-[400px]">
        <h1 className={narrow ? "t-head" : "t-page"}>Your plan is being written</h1>
        {!narrow && (
          <p className="t-body mt-2 text-ink-soft">
            {doing
              ? "Every screen is written in full before you see the plan. At the end you choose how your app looks."
              : "Every screen appears here as soon as it is decided. You can open each one while the others are still being written."}
          </p>
        )}
        {doing && (
          <p role="status" className="t-body mt-3 font-[600] text-tone-ink">
            {doing}
          </p>
        )}
        <ol className={cn("mt-5", narrow ? "space-y-2.5" : "space-y-3.5")}>
          {PLAN_PHASES.map((p, i) => (
            <li
              key={p}
              aria-current={i === now ? "step" : undefined}
              className={cn(
                "flex items-start gap-3",
                narrow ? "t-small" : "t-label",
                i === now ? "text-ink" : i < now ? "text-ink-soft" : "font-[480] text-ink-faint",
              )}
            >
              <Mark state={i < now ? "done" : i > now ? "next" : working ? "now" : "still"} />
              <span className={cn("min-w-0", i === now && working && "working-text")}>
                {PLAN_PHASE_TEXT[p]}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

const Mark = ({ state }: { state: "done" | "now" | "still" | "next" }) => (
  <span aria-hidden="true" className="relative grid h-5 w-5 shrink-0 place-items-center">
    {state === "done" && <Check className="h-4 w-4 text-tone-ink" strokeWidth={2.8} />}
    {state === "now" && <span className="absolute h-4 w-4 animate-ping rounded-full bg-tone opacity-25" />}
    {(state === "now" || state === "still") && <span className="h-2.5 w-2.5 rounded-full bg-tone" />}
    {state === "next" && <span className="h-2 w-2 rounded-full border-[1.5px] border-line-strong" />}
  </span>
);
