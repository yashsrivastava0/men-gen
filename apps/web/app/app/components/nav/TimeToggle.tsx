import { Menu } from "@base-ui/react/menu";
import { Check, Image as ImageIcon, MoonStar, Sprout, Sun, Sunrise, Sunset } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "~/lib/cn";
import { PHASE_LABEL, type Phase, type TimeMode } from "~/lib/phase";
import { loadReferenceManifest } from "~/scene/reference";
import { type Background, useUi } from "~/state/ui";

const ICON: Record<Phase, typeof Sun> = { dawn: Sunrise, day: Sun, golden: Sunset, night: MoonStar };
const MODES: TimeMode[] = ["auto", "dawn", "day", "golden", "night"];

/** Picks the light of the day: follow my clock, or a fixed morning, day, golden hour or night. */
export function TimeToggle({ className }: { className?: string }) {
  const phase = useUi((s) => s.phase);
  const timeMode = useUi((s) => s.timeMode);
  const setTimeMode = useUi((s) => s.setTimeMode);
  const savedBackground = useUi((s) => s.background);
  // ?background= in the address wins (screenshots and demos), as in SceneCanvas
  const background = (useBackgroundFromUrl() ?? savedBackground) as Background;
  const setBackground = useUi((s) => s.setBackground);
  const hasReference = useReferenceAvailable();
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
            {hasReference && (
              <>
                <Menu.Separator className="mx-2 my-1.5 h-px bg-[var(--hairline)]" />
                <Menu.Group>
                  <Menu.GroupLabel className="px-3 pt-1 pb-1 text-[12px] font-[650] tracking-[0.06em] text-[var(--ink-faint)] uppercase">
                    Background
                  </Menu.GroupLabel>
                  <Menu.RadioGroup value={background} onValueChange={(v) => setBackground(v as Background)}>
                    {BACKGROUNDS.map((b) => (
                      <Menu.RadioItem
                        key={b.value}
                        value={b.value}
                        className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2 outline-none select-none data-[highlighted]:bg-[var(--field)]"
                      >
                        <b.icon className="h-4 w-4 opacity-80" strokeWidth={1.9} />
                        <span className="flex-1">{b.label}</span>
                        <Menu.RadioItemIndicator>
                          <Check className="h-4 w-4" strokeWidth={2.2} />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Group>
              </>
            )}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

const BACKGROUNDS: { value: Background; label: string; icon: typeof Sun }[] = [
  { value: "meadow", label: "Living meadow", icon: Sprout },
  { value: "reference", label: "Reference picture", icon: ImageIcon },
];

/** True when the owner's reference pictures were imported (public/reference/manifest.json). */
function useReferenceAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let live = true;
    void loadReferenceManifest().then((m) => live && setAvailable(m !== null));
    return () => {
      live = false;
    };
  }, []);
  return available;
}

function useBackgroundFromUrl(): Background | null {
  const [value, setValue] = useState<Background | null>(null);
  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("background");
    setValue(v === "reference" || v === "meadow" ? v : null);
  }, []);
  return value;
}
