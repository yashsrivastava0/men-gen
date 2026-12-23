import { useEffect, useRef, useState } from "react";
import { phaseFromUrl } from "~/lib/phase";
import { loadReferenceManifest, referenceImageFor } from "~/scene/reference";
import type { MeadowScene, MeadowSceneOptions, SceneQuality } from "~/scene/types";
import { useUi } from "~/state/ui";
import { ScenePoster } from "./ScenePoster";

const QUALITIES: readonly SceneQuality[] = ["auto", "low", "medium", "high"];

/**
 * Mounts the living meadow once, behind every page, and keeps it running across navigations.
 * The still poster paints first; Three.js loads after the first paint and fades in when its
 * first frame is ready. The scene follows the UI store (light, page mode, scroll journey).
 */
export function SceneCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);
  // the reference picture shows as the still poster while its living version loads
  const [referencePoster, setReferencePoster] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let scene: MeadowScene | null = null;
    let cancelled = false;
    let cleanups: Array<() => void> = [];
    const teardown = () => {
      for (const off of cleanups) off();
      cleanups = [];
      scene?.dispose();
      scene = null;
    };

    const params = new URLSearchParams(window.location.search);
    const q = params.get("quality");
    const quality: SceneQuality = QUALITIES.includes(q as SceneQuality) ? (q as SceneQuality) : "auto";
    const freezeRaw = params.get("freeze");
    const freezeAt = freezeRaw !== null && freezeRaw !== "" ? Number(freezeRaw) || 0 : undefined;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const boot = async () => {
      const state = useUi.getState();
      const options: MeadowSceneOptions = {
        canvas,
        phase: phaseFromUrl(window.location.search) ?? state.phase,
        mode: state.sceneMode,
        reducedMotion: motionQuery.matches || params.get("still") === "1",
        quality,
        freezeAt,
        onFirstFrame: () => !cancelled && setLive(true),
      };
      // the owner's reference picture, when chosen and imported; else the living meadow
      const wanted = params.get("background") ?? state.background;
      const manifest = wanted === "reference" ? await loadReferenceManifest() : null;
      if (cancelled) return;
      if (manifest) {
        setReferencePoster(referenceImageFor(manifest, options.phase, window.innerWidth));
        const { createPlateScene } = await import("~/scene/plate");
        if (cancelled) return;
        scene = createPlateScene(options, manifest);
      } else {
        setReferencePoster(null);
        const { createMeadowScene } = await import("~/scene/meadow");
        if (cancelled) return;
        scene = createMeadowScene(options);
      }
      if (!scene) return;
      const s = scene;
      s.resize(window.innerWidth, window.innerHeight);
      s.setJourney(state.journey);

      cleanups.push(
        useUi.subscribe((next, prev) => {
          if (next.background !== prev.background && !params.get("background")) {
            // the visitor switched backgrounds: start again with the other one
            queueMicrotask(() => {
              teardown();
              void boot();
            });
            return;
          }
          if (next.phase !== prev.phase) s.setPhase(next.phase);
          if (next.sceneMode !== prev.sceneMode) s.setMode(next.sceneMode);
          if (next.journey !== prev.journey) s.setJourney(next.journey);
        }),
      );
      const onResize = () => s.resize(window.innerWidth, window.innerHeight);
      const onPointer = (e: PointerEvent) =>
        s.setPointer((e.clientX / window.innerWidth) * 2 - 1, -((e.clientY / window.innerHeight) * 2 - 1));
      const onLeave = () => s.setPointer(null, null);
      const onVisibility = () => s.setPaused(document.hidden);
      // calm pages slow down after a while without input (app/scene/pace.ts); any input wakes them
      const onInput = () => s.wake();
      const onFocus = () => s.setFocused(document.hasFocus());
      const quiet = { passive: true, capture: true } as const;
      const inputs = ["keydown", "wheel", "scroll", "pointerdown", "touchstart"] as const;
      s.setFocused(document.hasFocus());
      window.addEventListener("resize", onResize);
      window.addEventListener("pointermove", onPointer, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      document.addEventListener("visibilitychange", onVisibility);
      for (const type of inputs) window.addEventListener(type, onInput, quiet);
      window.addEventListener("focus", onFocus);
      window.addEventListener("blur", onFocus);
      cleanups.push(() => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("pointermove", onPointer);
        document.documentElement.removeEventListener("pointerleave", onLeave);
        document.removeEventListener("visibilitychange", onVisibility);
        for (const type of inputs) window.removeEventListener(type, onInput, quiet);
        window.removeEventListener("focus", onFocus);
        window.removeEventListener("blur", onFocus);
      });
    };

    const idle =
      window.requestIdleCallback?.bind(window) ??
      ((cb: () => void) => window.setTimeout(cb, 1) as unknown as number);
    const handle = idle(() => void boot(), { timeout: 700 });
    // the visitor turned reduced motion on or off: start the scene again with the new setting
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
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true" data-scene-live={live}>
      <ScenePoster />
      {referencePoster && (
        <img src={referencePoster} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full transition-opacity duration-[1200ms] ease-out"
        style={{ opacity: live ? 1 : 0 }}
      />
    </div>
  );
}
