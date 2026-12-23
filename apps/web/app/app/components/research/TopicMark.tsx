import { Check, Circle, CircleDashed, Contrast, type LucideIcon, Minus } from "lucide-react";
import { cn } from "~/lib/cn";
import type { TopicState } from "~/session/types";

const ICON: Record<Exclude<TopicState, "checking">, readonly [LucideIcon, string]> = {
  waiting: [Circle, "text-ink-faint opacity-60"],
  covered: [Check, "text-ok-ink"],
  partly: [Contrast, "text-tone-ink"],
  not_found: [Minus, "text-ink-faint"],
  dropped: [CircleDashed, "text-ink-faint"],
};

/** The state of a topic as a small mark; the words are always next to it or in its label. */
export function TopicMark({ state, className }: { state: TopicState; className?: string }) {
  if (state === "checking")
    return (
      <span aria-hidden="true" className={cn("relative grid h-4 w-4 shrink-0 place-items-center", className)}>
        <span className="absolute h-3 w-3 rounded-full bg-tone opacity-30 motion-safe:animate-ping" />
        <span className="h-2 w-2 rounded-full bg-tone" />
      </span>
    );
  const [Icon, look] = ICON[state];
  return <Icon aria-hidden="true" strokeWidth={2.4} className={cn("h-4 w-4 shrink-0", look, className)} />;
}
