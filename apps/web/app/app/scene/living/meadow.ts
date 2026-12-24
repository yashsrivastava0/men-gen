import type { Phase } from "~/lib/phase";
import type { SceneMode } from "~/state/ui";
import { beeBody, bumble } from "./bee";
import { fireflies } from "./fireflies";
import { createGrove, type Grove } from "./grove";
import { clamp, context2d, ease, H, mix, PERIOD, pathMask, smooth, surface, W } from "./math";
import { drifting } from "./petals";
import { ladybird, visit } from "./wildlife";

/**
 * The living meadow behind every page: ChatGPT's V3 "Living Meadow" ported to TypeScript, on the
 * exact photographs (public/meadow/). A port of its weather.js: the scene clock survives a pause, a
 * hidden tab and a change of light; day and night blend through a blue-hour sky in about 1.6 s.
 *
 * The page underneath shows the still photograph (the day <img>, and the night picture by CSS when
 * <html data-phase="night">). This canvas, the same size as the photographs and covered over the
 * window the same way, draws only what moves: by day the cut-out plants over the photo, at night
 * the whole night photo with its plants (so a quick switch can never show a frame of the wrong
 * sky). With reduced motion it stays hidden and the photographs are all there is.
 */

/** The meadow's assets, in public/meadow/ (byte-for-byte copies of V3's Source/images). */
export const MEADOW_ASSETS = {
  day: "/meadow/day.webp",
  twilight: "/meadow/twilight.webp",
  night: "/meadow/night.webp",
  ladybird: "/meadow/ladybird.webp",
  moth: "/meadow/moth.webp",
} as const;

/** Length of a whole change of light (day to night or back), as in V3. */
export const LIGHT_CHANGE_MS = 1610;

/**
 * How much each kind of page is "in use" (V3's focus): 0 on the homepage hero, 1 while typing or in
 * the workspace. More use means a quieter breeze, and the insects keep away from the busy middle.
 */
export const FOCUS: Record<SceneMode, number> = { hero: 0, composing: 1, workspace: 1, page: 0.5 };
const FOCUS_GLIDE_MS = 780;

/**
 * Frames per second: the homepage hero draws on every display frame (at most every 12 ms, as V3);
 * pages with big panels draw half as often (the glass blurs what is under it anyway), and a window
 * without focus slower still. A change of light or of page always runs at the full rate.
 */
export const PAGE_FPS: Record<SceneMode, number> = { hero: 0, composing: 0, workspace: 30, page: 30 };
const MIN_FRAME_MS = 12;
const UNFOCUSED_FPS = 20;

/** A gust: the breeze rises at once to the homepage's full strength and dies down in waves. */
export const GUST_MS = 2800;

export interface LivingMeadowOptions {
  /** The canvas to draw on; its size is set here (the photographs' size). */
  canvas: HTMLCanvasElement;
  /** The day photograph, already on the page (an <img> of MEADOW_ASSETS.day). */
  dayPhoto: HTMLImageElement;
  light: Phase;
  mode: SceneMode;
  /** The visitor asked for reduced motion: show the still photographs and draw nothing. */
  reducedMotion: boolean;
  /** Hold the meadow's clock at this many seconds (deterministic screenshots, ?freeze=). */
  freezeAt?: number;
  /** Some artwork could not be loaded; the still photograph stays. */
  onError?: (error: unknown) => void;
}

export interface LivingMeadow {
  /** Day or night: blends in about 1.6 s (at once when paused, still or frozen). */
  setLight(light: Phase): void;
  /** The kind of page: how busy the screen is and how often to draw. */
  setMode(mode: SceneMode): void;
  /** The visitor's pause button: the meadow holds still where it is. */
  setPaused(paused: boolean): void;
  /** The tab is hidden: stop drawing; the clock does not move while away. */
  setHidden(hidden: boolean): void;
  /** Whether the window has focus; without it, the meadow draws less often. */
  setFocused(focused: boolean): void;
  /** Nobody can see the moving layer (the soft picture covers it): stop drawing, except for a gust
   * or a change of light. */
  setResting(resting: boolean): void;
  /** One gust of wind, for GUST_MS; nothing when paused or still. */
  gust(): void;
  /** Resolves when the first moving frame of the starting light is on the canvas. */
  readonly ready: Promise<void>;
  /** For tests and diagnostics (?scene-debug=1): frames drawn so far and the day-to-night mix. */
  stats(): { draws: number; mix: number };
  dispose(): void;
}

interface Glide {
  from: number;
  to: number;
  at: number;
  length: number;
}

function load(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img.decode().then(() => img);
}

function decoded(img: HTMLImageElement): Promise<HTMLImageElement> {
  return img.decode().then(() => img);
}

export function createLivingMeadow(o: LivingMeadowOptions): LivingMeadow {
  const canvas = o.canvas;
  canvas.width = W;
  canvas.height = H;
  const front = context2d(canvas, { alpha: true });

  const still = o.reducedMotion;
  const frozenMs = o.freezeAt !== undefined ? Math.max(0, o.freezeAt) * 1000 : null;
  canvas.hidden = still;

  let dayGrove: Grove | null = null;
  let nightGrove: Grove | null = null;
  let bee: HTMLCanvasElement | null = null;
  let beetle: HTMLImageElement | null = null;
  let moth: HTMLImageElement | null = null;
  let night: HTMLImageElement | null = null;
  let compositing: CanvasRenderingContext2D | null = null;
  let twilightCut: HTMLCanvasElement | null = null;

  /** The light the meadow starts in; its artwork loads first. */
  const startNight = o.light === "night";
  let requestedNight = startNight;
  let activeNight = startNight;
  let sceneMix = Number(startNight);
  let fade: Glide | null = null;

  let mode = o.mode;
  let focus = FOCUS[mode];
  let focusGlide: Glide | null = null;

  // The meadow's own clock, in ms: it holds through a pause and a hidden tab.
  let paused = still;
  let resting = false;
  let gustFrom: number | null = null;
  let hidden = typeof document !== "undefined" && document.hidden;
  let windowFocused = true;
  let clock = performance.now();
  let heldMs = 0;
  let sleepAt: number | null = hidden ? clock : null;
  let lastMs = 0;
  let lastDrawn = -Infinity;
  let draws = 0;
  let raf = 0;
  let disposed = false;
  let firstFrame: () => void = () => {};
  const ready = new Promise<void>((resolve) => {
    firstFrame = resolve;
  });

  const msAt = (now: number) => frozenMs ?? (paused ? heldMs : Math.max(0, (sleepAt ?? now) - clock));
  const gardenClock = (now: number) =>
    (((msAt(now) % (PERIOD * 1000)) + PERIOD * 1000) % (PERIOD * 1000)) / 1000;
  const canDrawBoth = () =>
    dayGrove !== null &&
    nightGrove !== null &&
    night !== null &&
    compositing !== null &&
    twilightCut !== null;
  /** The artwork for the light in force (both, in the middle of a change) is ready. */
  const canDraw = () =>
    sceneMix <= 0 ? dayGrove !== null : sceneMix >= 1 ? nightGrove !== null : canDrawBoth();

  function focusAt(now: number): number {
    if (!focusGlide) return focus;
    const k = clamp((now - focusGlide.at) / focusGlide.length);
    focus = mix(focusGlide.from, focusGlide.to, smooth(k));
    if (k === 1) focusGlide = null;
    return focus;
  }

  /** How strong the gust is now, 0 to 1. */
  function gustNow(now: number): number {
    if (gustFrom === null) return 0;
    const k = (now - gustFrom) / GUST_MS;
    if (k >= 1) {
      gustFrom = null;
      return 0;
    }
    return ease(k, 0, 0.15) * (1 - ease(k, 0.38, 1)) * (0.88 + 0.12 * Math.sin(k * 15));
  }

  function renderGrove(
    ctx: CanvasRenderingContext2D,
    view: Grove,
    isNightView: boolean,
    t: number,
    f: number,
    wind: number,
  ) {
    view.draw(ctx, t, wind);
    if (isNightView) {
      if (sceneMix > 0.55 && moth) {
        ctx.save();
        ctx.globalAlpha = ease(sceneMix, 0.55, 0.95);
        visit(ctx, moth, t, f, wind, view.rig);
        ctx.restore();
      }
      fireflies(ctx, t, f, wind, ease(sceneMix, 0.79, 1));
    } else {
      drifting(ctx, t, f, wind);
      if (beetle) ladybird(ctx, beetle, t, f);
      if (bee) bumble(ctx, bee, t, f, wind, view.rig);
    }
  }

  function paint(now: number) {
    if (disposed || still || hidden) return;
    if (fade) {
      const k = clamp((now - fade.at) / fade.length);
      sceneMix = mix(fade.from, fade.to, smooth(k));
      if (k === 1) fade = null;
    }
    if (!canDraw()) return;
    const t = gardenClock(now);
    const f = focusAt(now);
    const amount = mix((1 - f * 0.54) * (1 - sceneMix * 0.44), 1, gustNow(now));
    const between = sceneMix > 0 && sceneMix < 1;
    if (between && dayGrove && nightGrove && night && compositing && twilightCut) {
      // The two sets of flowers share a wind phase while the light changes. One warm surface is
      // reused across fades, to avoid a large allocation on click.
      front.globalAlpha = 1;
      front.drawImage(o.dayPhoto, 0, 0, W, H);
      renderGrove(front, dayGrove, false, t, f, amount);
      const c = compositing;
      const stars = ease(sceneMix, 0.54, 0.995);
      c.drawImage(night, 0, 0, W, H);
      if (stars < 1) {
        // Stage the first stars over the smooth open sky, leaving the plant borders aligned to
        // the final night photo during the entire transition.
        c.globalAlpha = 1 - stars;
        c.drawImage(twilightCut, 410, 0);
        c.globalAlpha = 1;
      }
      renderGrove(c, nightGrove, true, t, f, amount);
      front.globalAlpha = sceneMix;
      front.drawImage(c.canvas, 0, 0);
      front.globalAlpha = 1;
    } else if (sceneMix >= 1 && nightGrove && night) {
      // A single frame always holds both the night sky and its plants: no race with the page.
      front.drawImage(night, 0, 0, W, H);
      renderGrove(front, nightGrove, true, t, f, amount);
    } else if (dayGrove) {
      front.clearRect(0, 0, W, H);
      renderGrove(front, dayGrove, false, t, f, amount);
    }
    lastMs = now;
    lastDrawn = now;
    draws += 1;
    firstFrame();
  }

  function interval(): number {
    if (fade || focusGlide || gustFrom !== null) return MIN_FRAME_MS;
    const fps = windowFocused ? PAGE_FPS[mode] : Math.min(UNFOCUSED_FPS, PAGE_FPS[mode] || UNFOCUSED_FPS);
    return fps > 0 ? 1000 / fps - 4 : MIN_FRAME_MS;
  }

  function moving(): boolean {
    if (disposed || still || hidden || frozenMs !== null) return false;
    if (fade !== null || focusGlide !== null || gustFrom !== null) return true;
    return !paused && !resting;
  }

  function tick(now: number) {
    raf = 0;
    if (disposed) return;
    if (now - lastDrawn >= interval()) paint(now);
    if (moving()) raf = requestAnimationFrame(tick);
  }

  /** Draw again soon: one frame now, and keep going if anything moves. */
  function queue() {
    if (disposed || still || raf) return;
    raf = requestAnimationFrame((now) => {
      raf = 0;
      paint(now);
      if (moving()) raf = requestAnimationFrame(tick);
    });
  }

  function choose(toNight: boolean) {
    if (toNight && !nightGrove) return; // applied when the night artwork is ready
    if (!toNight && !dayGrove) return;
    activeNight = toNight;
    const target = Number(toNight);
    if (still || paused || frozenMs !== null || !canDrawBoth()) {
      sceneMix = target;
      fade = null;
    } else if (sceneMix !== target || fade) {
      fade = {
        from: sceneMix,
        to: target,
        at: performance.now(),
        length: Math.max(180, LIGHT_CHANGE_MS * Math.abs(target - sceneMix)),
      };
    }
    queue();
  }

  // ---- loading: the starting light first, the other one next ---------------------------------
  const daySet = () =>
    Promise.all([decoded(o.dayPhoto), load(MEADOW_ASSETS.ladybird)]).then(([photo, lb]) => {
      if (disposed) return;
      beetle = lb;
      dayGrove = createGrove(photo, false);
      bee = beeBody();
    });
  const nightSet = () =>
    Promise.all([load(MEADOW_ASSETS.night), load(MEADOW_ASSETS.twilight), load(MEADOW_ASSETS.moth)]).then(
      ([nightPhoto, twilight, mothImg]) => {
        if (disposed) return;
        night = nightPhoto;
        moth = mothImg;
        nightGrove = createGrove(nightPhoto, true);
        compositing = context2d(surface(W, H), { alpha: false });
        compositing.drawImage(nightPhoto, 0, 0, W, H);
        // The blue-hour sky is prepared once, before the light button is needed.
        twilightCut = surface(1126, 570);
        const p = context2d(twilightCut);
        p.translate(-410, 0);
        pathMask(p, [
          [491, 0],
          [1536, 0],
          [1343, 235],
          [1036, 376],
          [832, 530],
          [450, 570],
          [410, 202],
        ]);
        p.globalCompositeOperation = "source-in";
        p.drawImage(twilight, 0, 0, W, H);
      },
    );

  if (still) firstFrame();
  else {
    const first = startNight ? nightSet : daySet;
    const second = startNight ? daySet : nightSet;
    first()
      .then(() => {
        if (disposed) return;
        queue();
        return second();
      })
      .then(() => {
        if (disposed) return;
        if (activeNight !== requestedNight) choose(requestedNight);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        // keep whatever is ready; the still photographs stay underneath
        o.onError?.(error);
      });
  }

  return {
    ready,
    stats: () => ({ draws, mix: sceneMix }),
    setLight(light) {
      requestedNight = light === "night";
      choose(requestedNight);
    },
    setMode(next) {
      if (next === mode) return;
      mode = next;
      const target = FOCUS[next];
      if (still || frozenMs !== null) {
        focus = target;
        focusGlide = null;
      } else if (target !== focus || focusGlide) {
        const now = performance.now();
        focusGlide = { from: focusAt(now), to: target, at: now, length: FOCUS_GLIDE_MS };
      }
      queue();
    },
    setPaused(stop) {
      if (still || stop === paused) return;
      const now = performance.now();
      if (stop) heldMs = msAt(lastMs || now);
      else clock = now - heldMs;
      paused = stop;
      if (paused && fade) {
        sceneMix = Number(activeNight);
        fade = null;
      }
      queue();
    },
    setHidden(nextHidden) {
      if (nextHidden === hidden) return;
      const now = performance.now();
      if (nextHidden) sleepAt = now;
      else {
        if (sleepAt !== null && !paused) clock += now - sleepAt;
        sleepAt = null;
      }
      hidden = nextHidden;
      queue();
    },
    setFocused(next) {
      windowFocused = next;
    },
    setResting(next) {
      if (next === resting) return;
      resting = next;
      if (!next) queue();
    },
    gust() {
      if (still || paused || frozenMs !== null) return;
      gustFrom = performance.now();
      queue();
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      front.clearRect(0, 0, W, H);
    },
  };
}
