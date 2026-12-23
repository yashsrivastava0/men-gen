import { useEffect, useRef, useState } from "react";
import type { LivingMeadow } from "~/scene/living/meadow";
import { type SceneMode, useUi } from "~/state/ui";

/**
 * The day photograph (public/meadow/); the night one is a CSS background (app.css, .meadow-night).
 * public/phase.js preloads the one in force with high priority before the first paint.
 */
const DAY_PHOTO = "/meadow/day.webp";
/** The same photographs, blurred once (scripts/soften-meadow.mjs), for the pages with paper on them. */
const SOFT_PHOTOS = ["/meadow/day-soft.webp", "/meadow/night-soft.webp"] as const;
const isSoft = (mode: SceneMode) => mode === "workspace";
/** The soft picture is fully in after this long (app.css, .meadow-soft). */
const SOFT_IN_MS = 850;
/** How long the wind shows through the soft picture. */
const GUST_SHOWS_MS = 1900;
/** Pages that open with the soft picture (the same rule as public/phase.js), and how long they go first. */
const SOFT_PAGES = /^\/(app|examples)(\/|$)/;
const SOFT_PAGES_FIRST_MS = 2500;

/**
 * The living meadow behind every page, mounted once and kept running across navigations: ChatGPT's
 * V3 photographs with their moving plants, insects and fireflies (app/scene/living/). The still
 * photograph paints first (the day <img>, or the night picture by CSS when <html data-phase="night">);
 * the moving layer loads after the first paint and draws over the same photograph, the same size
 * and covered the same way, so nothing jumps when it starts. The scene follows the UI store: the
 * light, the kind of page and the pause button.
 *
 * On a project's pages the meadow goes out of focus: a picture blurred once is faded over it and the
 * moving layer stops, which leaves the computer to the page. An approval lets a gust through.
 */
export function SceneCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dayRef = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);
  const [gusting, setGusting] = useState(false);
  const soft = useUi((s) => isSoft(s.sceneMode));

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
      const code = await import("~/scene/living/meadow").catch(() => null);
      if (cancelled) return;
      if (!code) {
        // no network: the photograph stays, and it begins to move when the network is back
        const again = () => void boot();
        window.addEventListener("online", again, { once: true });
        cleanups.push(() => window.removeEventListener("online", again));
        return;
      }
      const { createLivingMeadow } = code;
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
      for (const src of SOFT_PHOTOS) new Image().src = src;

      // rest once the soft picture covers everything; wake before it thins or goes
      let restTimer = 0;
      let gustTimer = 0;
      const rest = (after: number) => {
        window.clearTimeout(restTimer);
        restTimer = window.setTimeout(() => s.setResting(isSoft(useUi.getState().sceneMode)), after);
      };
      const wake = () => {
        window.clearTimeout(restTimer);
        s.setResting(false);
      };
      const blow = () => {
        const now = useUi.getState();
        if (now.motionPaused || motionQuery.matches) return;
        wake();
        s.gust();
        if (!isSoft(now.sceneMode)) return;
        setGusting(true);
        window.clearTimeout(gustTimer);
        gustTimer = window.setTimeout(() => {
          setGusting(false);
          rest(SOFT_IN_MS);
        }, GUST_SHOWS_MS);
      };
      if (isSoft(state.sceneMode)) void s.ready.then(() => rest(SOFT_IN_MS));
      cleanups.push(() => {
        window.clearTimeout(restTimer);
        window.clearTimeout(gustTimer);
      });

      cleanups.push(
        useUi.subscribe((next, prev) => {
          if (next.phase !== prev.phase) s.setLight(next.phase);
          if (next.sceneMode !== prev.sceneMode) {
            s.setMode(next.sceneMode);
            if (isSoft(next.sceneMode)) rest(SOFT_IN_MS);
            else wake();
          }
          if (next.gusts !== prev.gusts) blow();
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
    let handle = 0;
    const start = () => {
      window.clearTimeout(waiting);
      stopWaiting();
      handle = idle(() => void boot(), { timeout: 700 });
    };
    // A project's pages need the moving layer only for a gust, so their own work goes first.
    const waiting = window.setTimeout(
      start,
      SOFT_PAGES.test(window.location.pathname) ? SOFT_PAGES_FIRST_MS : 0,
    );
    const stopWaiting = useUi.subscribe((next, prev) => {
      if (next.sceneMode !== prev.sceneMode && !isSoft(next.sceneMode)) start();
    });
    // the visitor turned reduced motion on or off: start again with the new setting
    const onMotionChange = () => {
      teardown();
      void boot();
    };
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      cancelled = true;
      window.clearTimeout(waiting);
      stopWaiting();
      window.cancelIdleCallback?.(handle);
      motionQuery.removeEventListener("change", onMotionChange);
      teardown();
    };
  }, []);

  return (
    <div
      className="meadow pointer-events-none fixed inset-0 -z-10"
      aria-hidden="true"
      data-scene-live={live}
      data-soft={soft}
      data-gust={gusting}
    >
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
      <div className="meadow-layer meadow-soft">
        <div className="meadow-soft-day" />
        <div className="meadow-soft-night" />
      </div>
      <div className="meadow-light" />
    </div>
  );
}
