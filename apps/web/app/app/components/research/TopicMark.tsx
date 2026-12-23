import { Check, Circle, CircleDashed, type LucideIcon, Minus } from "lucide-react";
import { cn } from "~/lib/cn";
import type { TopicState } from "~/session/types";

const ICON: Record<Exclude<TopicState, "checking" | "partly">, readonly [LucideIcon, string]> = {
  waiting: [Circle, "text-ink-faint opacity-60"],
  covered: [Check, "text-ok-ink"],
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
  if (state === "partly")
    // a disc that is half full; the usual icon for it has a gap around the half and reads as a letter D
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("h-4 w-4 shrink-0 text-tone-ink", className)}>
        <circle cx="12" cy="12" r="9.4" fill="none" stroke="currentColor" strokeWidth="2.2" />
        <path d="M12 2.6a9.4 9.4 0 0 0 0 18.8z" fill="currentColor" />
      </svg>
    );
  const [Icon, look] = ICON[state];
  return <Icon aria-hidden="true" strokeWidth={2.4} className={cn("h-4 w-4 shrink-0", look, className)} />;
}
