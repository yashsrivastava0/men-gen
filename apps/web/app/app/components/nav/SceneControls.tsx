import type { MouseEvent } from "react";
import { cn } from "~/lib/cn";
import { clearPhaseOverride } from "~/lib/phase";
import { useUi } from "~/state/ui";

/**
 * ChatGPT's V3 meadow controls, at the right end of the menu: the crescent switches to night and
 * the sun back to day (the meadow blends through a blue-hour sky); the other button pauses the
 * breeze, the insects and the fireflies. A thin rule separates them from the menu's links. On a project's
 * page the meadow is at rest, so only the light is left (`lightOnly`).
 */
export function SceneControls({ className, lightOnly }: { className?: string; lightOnly?: boolean }) {
  const phase = useUi((s) => s.phase);
  const setLight = useUi((s) => s.setLight);
  const paused = useUi((s) => s.motionPaused);
  const setPaused = useUi((s) => s.setMotionPaused);
  const night = phase === "night";

  return (
    <fieldset className={cn("scene-controls", className)} aria-label="Meadow settings">
      <button
        type="button"
        className="scene-button"
        aria-pressed={night}
        aria-label="Night mode"
        title={night ? "Switch to day" : "Switch to night"}
        onMouseDown={keepTyping}
        onClick={() => {
          clearPhaseOverride();
          setLight(night ? "day" : "night");
        }}
      >
        <svg className="scene-icon scene-off" aria-hidden="true" viewBox="0 0 24 24">
          <path d="M20.65 14.08A9 9 0 0 1 9.92 3.35a9.02 9.02 0 1 0 10.73 10.73Z" />
        </svg>
        <svg className="scene-icon scene-on" aria-hidden="true" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="4.3" />
          <path d="M12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8m0-14.8-1.8 1.8M6.4 17.6l-1.8 1.8" />
        </svg>
      </button>
      {!lightOnly && (
        <button
          type="button"
          className="scene-button"
          aria-pressed={paused}
          aria-label={paused ? "Play meadow motion" : "Pause meadow motion"}
          title={paused ? "Play motion" : "Pause motion"}
          onMouseDown={keepTyping}
          onClick={() => setPaused(!paused)}
        >
          <svg className="scene-icon scene-pause scene-off" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M8 4.5v15m8-15v15" strokeWidth={3.6} />
          </svg>
          <svg className="scene-icon scene-pause scene-play scene-on" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M6 4 20 12 6 20Z" />
          </svg>
        </button>
      )}
    </fieldset>
  );
}

/**
 * A pointer click on these buttons keeps the focus and the selection in the box being typed in
 * (V3); keyboard users still reach both buttons in the normal tab order.
 */
function keepTyping(event: MouseEvent) {
  const active = document.activeElement;
  if (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) event.preventDefault();
}
