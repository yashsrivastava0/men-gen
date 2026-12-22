import { Menu } from "@base-ui/react/menu";
import { Check, MoonStar, Sun, Sunrise, Sunset } from "lucide-react";
import { cn } from "~/lib/cn";
import { PHASE_LABEL, type Phase, type TimeMode } from "~/lib/phase";
import { useUi } from "~/state/ui";

const ICON: Record<Phase, typeof Sun> = { dawn: Sunrise, day: Sun, golden: Sunset, night: MoonStar };
const MODES: TimeMode[] = ["auto", "dawn", "day", "golden", "night"];

/** Picks the light of the day: follow my clock, or a fixed morning, day, golden hour or night. */
export function TimeToggle({ className }: { className?: string }) {
  const phase = useUi((s) => s.phase);
  const timeMode = useUi((s) => s.timeMode);
  const setTimeMode = useUi((s) => s.setTimeMode);
  const Icon = ICON[phase];

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Light: ${PHASE_LABEL[phase]}. Change the time of day`}
        className={cn(
          "grid h-9 w-9 place-items-center rounded-full text-[var(--glass-text)] transition-colors hover:bg-white/30 data-[popup-open]:bg-white/35",
          className,
        )}
      >
        <Icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={10} align="end" className="z-50">
          <Menu.Popup className="glass glass-strong min-w-52 origin-[var(--transform-origin)] rounded-2xl p-1.5 text-sm transition-[transform,opacity] duration-200 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0">
            <Menu.RadioGroup
              value={timeMode}
              onValueChange={(value) => {
                try {
                  sessionStorage.removeItem("mobigen-tod");
                } catch {}
                setTimeMode(value as TimeMode);
              }}
            >
              {MODES.map((mode) => {
                const ModeIcon = mode === "auto" ? Sun : ICON[mode];
                return (
                  <Menu.RadioItem
                    key={mode}
                    value={mode}
                    className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2 outline-none select-none data-[highlighted]:bg-white/45"
                  >
                    <ModeIcon className="h-4 w-4 opacity-80" strokeWidth={1.9} />
                    <span className="flex-1">{mode === "auto" ? "Follow my clock" : PHASE_LABEL[mode]}</span>
                    <Menu.RadioItemIndicator>
                      <Check className="h-4 w-4" strokeWidth={2.2} />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                );
              })}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
