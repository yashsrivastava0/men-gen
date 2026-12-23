import { useEffect, useRef, useState } from "react";
import type { LivingMeadow } from "~/scene/living/meadow";
import { useUi } from "~/state/ui";

/**
 * The day photograph (public/meadow/); the night one is a CSS background (app.css, .meadow-night).
 * public/phase.js preloads the one in force with high priority before the first paint.
 */
const DAY_PHOTO = "/meadow/day.webp";

/**
 * The living meadow behind every page, mounted once and kept running across navigations: ChatGPT's
 * V3 photographs with their moving plants, insects and fireflies (app/scene/living/). The still
 * photograph paints first (the day <img>, or the night picture by CSS when <html data-phase="night">);
 * the moving layer loads after the first paint and draws over the same photograph, the same size
 * and covered the same way, so nothing jumps when it starts. The scene follows the UI store: the
 * light, the kind of page and the pause button.
 */
export function SceneCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dayRef = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const dayPhoto = dayRef.current;
    if (!canvas || !dayPhoto) return;
    let scene: LivingMeadow | null = null;
    let cancelled = false;
    let cleanups: Array<() => void> = [];
    const teardown = () => {
      for (const off of cleanups) off();
      cleanups = [];
      scene?.dispose();
      scene = null;
    };

    const params = new URLSearchParams(window.location.search);
    const freezeRaw = params.get("freeze");
    const freezeAt = freezeRaw !== null && freezeRaw !== "" ? Number(freezeRaw) || 0 : undefined;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const boot = async () => {
      const { createLivingMeadow } = await import("~/scene/living/meadow");
      if (cancelled) return;
      const state = useUi.getState();
      const s = createLivingMeadow({
        canvas,
        dayPhoto,
        light: state.phase,
        mode: state.sceneMode,
        reducedMotion: motionQuery.matches || params.get("still") === "1",
        freezeAt,
        onError: (error) =>
          console.warn("The meadow's moving layer could not load; the photograph stays.", error),
      });
      scene = s;
      if (params.get("scene-debug") === "1") (window as Window & { __meadow?: LivingMeadow }).__meadow = s;
      s.setPaused(state.motionPaused);
      s.setFocused(document.hasFocus());
      s.setHidden(document.hidden);
      void s.ready.then(() => !cancelled && setLive(true));

      cleanups.push(
        useUi.subscribe((next, prev) => {
          if (next.phase !== prev.phase) s.setLight(next.phase);
          if (next.sceneMode !== prev.sceneMode) s.setMode(next.sceneMode);
          if (next.motionPaused !== prev.motionPaused) s.setPaused(next.motionPaused);
        }),
      );
      const onVisibility = () => s.setHidden(document.hidden);
      const onFocus = () => s.setFocused(document.hasFocus());
      document.addEventListener("visibilitychange", onVisibility);
      window.addEventListener("focus", onFocus);
      window.addEventListener("blur", onFocus);
      cleanups.push(() => {
        document.removeEventListener("visibilitychange", onVisibility);
        window.removeEventListener("focus", onFocus);
        window.removeEventListener("blur", onFocus);
      });
    };

    const idle =
      window.requestIdleCallback?.bind(window) ??
      ((cb: () => void) => window.setTimeout(cb, 1) as unknown as number);
    const handle = idle(() => void boot(), { timeout: 700 });
    // the visitor turned reduced motion on or off: start again with the new setting
    const onMotionChange = () => {
      teardown();
      void boot();
    };
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      cancelled = true;
      window.cancelIdleCallback?.(handle);
      motionQuery.removeEventListener("change", onMotionChange);
      teardown();
    };
  }, []);

  return (
    <div className="meadow pointer-events-none fixed inset-0 -z-10" aria-hidden="true" data-scene-live={live}>
      <img
        ref={dayRef}
        className="meadow-layer"
        src={DAY_PHOTO}
        alt=""
        width={1672}
        height={941}
        decoding="async"
        // low: React adds no preload of its own; public/phase.js raises the light in force
        fetchPriority="low"
      />
      <div className="meadow-layer meadow-night" />
      <canvas ref={canvasRef} className="meadow-layer" width={1672} height={941} />
      <div className="meadow-light" />
    </div>
  );
}
