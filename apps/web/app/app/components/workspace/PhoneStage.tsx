import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Phone } from "~/components/phone/Phone";
import type { Scenario } from "~/demo/types";
import type { PreviewState } from "~/demo/workspace";
import { cn } from "~/lib/cn";

/**
 * Counts up to `target` one part at a time, so a group of answers makes the app grow piece by
 * piece. A different `key` (another screen) starts from the first part while `grow` is on,
 * and jumps straight to the target otherwise.
 */
function useSteppedReveal(target: number, key: string, grow: boolean): number {
  const [state, setState] = useState({ key, value: target });
  const current = state.key === key ? state.value : grow ? Math.min(1, target) : target;
  useEffect(() => {
    if (state.key !== key) {
      setState({ key, value: grow ? Math.min(1, target) : target });
      return;
    }
    if (state.value === target) return;
    if (state.value > target) {
      setState({ key, value: target });
      return;
    }
    const t = window.setTimeout(() => setState({ key, value: state.value + 1 }), 190);
    return () => window.clearTimeout(t);
  }, [state, key, target, grow]);
  return current;
}

/** The live preview: one phone on the meadow, the screens seen so far above it. */
export function PhoneStage({
  scenario,
  preview,
  growing,
}: {
  scenario: Scenario;
  preview: PreviewState;
  /** The interview is on: new parts appear one by one. */
  growing: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  // a new answer moves the preview to the screen it changed
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset the manual pick when the preview moves on
  useEffect(() => {
    setPicked(null);
  }, [preview.screenId, preview.reveal]);

  const screenId = picked && preview.screens.some((s) => s.id === picked) ? picked : preview.screenId;
  const target =
    screenId === preview.screenId
      ? preview.reveal
      : (preview.screens.find((s) => s.id === screenId)?.reveal ?? 1);
  const reveal = useSteppedReveal(target, screenId, growing);
  const screen = scenario.preview.screens.find((s) => s.id === screenId);
  const total = screen?.blocks.length ?? 0;

  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-3 px-2 pt-1 pb-2">
      {preview.screens.length > 1 && (
        <div
          role="tablist"
          aria-label="Screens of the example app"
          className="glass glass-thin flex max-w-full gap-1 overflow-x-auto rounded-full p-1 scrollbar-none"
        >
          {preview.screens.map((s) => {
            const name = scenario.preview.screens.find((x) => x.id === s.id)?.name ?? s.id;
            const on = s.id === screenId;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setPicked(s.id)}
                className={cn(
                  "h-8 shrink-0 rounded-full px-3.5 text-[13px] font-[600] transition-colors",
                  on
                    ? "bg-[var(--glass-strong)] text-[var(--ink)] shadow-sm"
                    : "text-[var(--glass-text)]/75 hover:bg-white/25",
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
      <div className="relative min-h-0 w-full flex-1">
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
          <div className="relative aspect-[9/19.4] h-[min(calc(100%-32px),740px)]">
            <Phone
              model={scenario.preview}
              screenId={screenId}
              reveal={reveal}
              className="h-full"
              style={{ viewTransitionName: "app-phone" }}
              label={`Example app preview: ${scenario.preview.appName}, ${screen?.name ?? ""} screen`}
            />
            <AnimatePresence>
              {growing && reveal <= 1 && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="pointer-events-none absolute inset-x-[11%] top-1/2 -translate-y-1/2 rounded-2xl bg-[var(--color-navy)]/80 px-4 py-3 text-center text-[13.5px] leading-snug font-[560] text-white shadow-lg backdrop-blur"
                >
                  Your app appears here, part by part, as you answer.
                </motion.p>
              )}
            </AnimatePresence>
          </div>
          <p className="on-sky tabular shrink-0 text-center text-[13px] font-[560]" aria-live="polite">
            {screen?.name} · {growing ? `${Math.min(reveal, total)} of ${total} parts` : "complete"}
            <span className="opacity-75"> · Example preview</span>
          </p>
        </div>
      </div>
    </div>
  );
}
