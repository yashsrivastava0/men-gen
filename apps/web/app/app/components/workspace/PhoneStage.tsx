import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { Phone } from "~/components/phone/Phone";
import type { Scenario } from "~/demo/types";
import type { PreviewState } from "~/demo/workspace";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";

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
  fresh = false,
}: {
  scenario: Scenario;
  preview: PreviewState;
  /** The interview is on: new parts appear one by one. */
  growing: boolean;
  /** Nothing is answered yet: the caption says how the app will fill in. */
  fresh?: boolean;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const platform = useUi((s) => s.platform);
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
  const shown = Math.min(reveal, total);
  const complete = !growing || shown >= total;

  return (
    <div className="@container flex h-full min-h-0 flex-col items-center gap-3 px-2 pt-1 pb-2">
      {preview.screens.length > 1 && (
        <div
          role="tablist"
          aria-label="Screens of the example app"
          className="switch-track max-w-full gap-1 overflow-x-auto scrollbar-none"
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
                  "relative h-8 shrink-0 rounded-full px-3.5 text-[13px] font-[600] transition-colors",
                  on ? "text-[var(--switch-on-ink)]" : "text-white hover:bg-white/15",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="phone-screen-tab"
                    className="switch-on absolute inset-0 rounded-full"
                    transition={{ type: "spring", stiffness: 280, damping: 30 }}
                  />
                )}
                <span className="relative">{name}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="relative min-h-0 w-full flex-1">
        <div className="absolute inset-0 grid place-items-center">
          <div className="relative aspect-[9/19.4] h-[min(100%,740px)]">
            <Phone
              model={scenario.preview}
              screenId={screenId}
              reveal={reveal}
              placeholders
              platform={platform}
              className="h-full"
              style={{ viewTransitionName: "app-phone" }}
              label={`Example app preview: ${scenario.preview.appName}, ${screen?.name ?? ""} screen`}
            />
          </div>
        </div>
      </div>
      <PartsCaption name={screen?.name ?? ""} shown={shown} total={total} complete={complete} fresh={fresh} />
    </div>
  );
}

/**
 * Under the phone, on a small glass pill (it sits over the flowers): which screen this is, how
 * many of its parts are drawn, and that it is an example.
 */
function PartsCaption({
  name,
  shown,
  total,
  complete,
  fresh,
}: {
  name: string;
  shown: number;
  total: number;
  complete: boolean;
  fresh: boolean;
}) {
  const said = complete
    ? `${name} screen, complete. Example preview.`
    : `${name} screen, ${shown} of ${total} parts drawn. Example preview.`;
  return (
    <div className="glass glass-strong flex h-9 max-w-full shrink-0 items-center gap-2.5 rounded-full pr-3.5 pl-1.5 text-[13px] font-[600]">
      <span className="rounded-full bg-[var(--hairline)] px-2 py-0.5 text-[12px] font-[650] text-[var(--ink-soft)]">
        Example
      </span>
      <span className="truncate">{fresh ? "Fills in as you answer" : name}</span>
      {complete ? (
        <span className="inline-flex shrink-0 items-center gap-1 text-[var(--ink-soft)]">
          <Check className="h-3.5 w-3.5 text-ok" strokeWidth={2.6} aria-hidden="true" />
          Complete
        </span>
      ) : (
        <>
          <span className="hidden shrink-0 items-center gap-[3px] @sm:flex" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <span
                key={i}
                className={cn(
                  "h-1.5 w-2.5 rounded-full transition-colors duration-500 ease-[var(--ease-glide)]",
                  i < shown ? "bg-[var(--ink-soft)]" : "bg-[var(--hairline)]",
                )}
              />
            ))}
          </span>
          <span className="tabular shrink-0 text-[var(--ink-soft)]">
            {shown} of {total}
          </span>
        </>
      )}
      <span className="sr-only" aria-live="polite">
        {said}
      </span>
    </div>
  );
}
