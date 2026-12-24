import { motion } from "motion/react";
import { cn } from "~/lib/cn";

const CHIPS = [
  { chip: "Class bookings", idea: "Let members book yoga classes and buy class passes" },
  { chip: "Safety checks", idea: "Let site crews log daily safety checks and report hazards" },
  { chip: "Clinic visits", idea: "Let patients book clinic visits and get reminders" },
  { chip: "Online shop", idea: "Sell our plants online with delivery to the door" },
] as const;

/** A few example ideas under the text while composing. Picking one replaces the text. */
export function ExampleChips({
  current,
  onPick,
  className,
}: {
  current: string;
  onPick: (idea: string) => void;
  className?: string;
}) {
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0, transition: { delay: 0.18, duration: 0.35 } }}
      exit={{ opacity: 0, transition: { duration: 0.12 } }}
      className={cn(
        "mt-3 -mr-1 flex items-center gap-1.5 overflow-x-auto pr-6 pb-0.5 scrollbar-none",
        // a soft edge where the row scrolls on narrow screens
        "[mask-image:linear-gradient(to_right,#000_calc(100%-28px),transparent)]",
        className,
      )}
    >
      <span className="mr-1 shrink-0 text-[13px] font-[600] text-[var(--glass-text)]/60">Try</span>
      {CHIPS.map((c) => {
        const active = current === c.idea;
        return (
          <button
            key={c.chip}
            type="button"
            aria-pressed={active}
            // keep the focus in the text field, so picking a chip never closes the composer
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(c.idea)}
            title={c.idea}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-[560] whitespace-nowrap text-[var(--glass-text)] transition-colors",
              active
                ? "border-[var(--glass-text)]/30 bg-[var(--glass-text)]/10"
                : "border-[var(--hairline)] bg-[var(--field)] hover:bg-[var(--glass-text)]/8",
            )}
          >
            {c.chip}
          </button>
        );
      })}
    </motion.div>
  );
}
