import type { SceneMode } from "~/state/ui";

/**
 * How often the meadow draws. Every frame the scene draws, the browser also re-blurs every glass
 * panel over it (backdrop-filter), so drawing less where nobody can tell is the cheapest way to
 * keep integrated graphics cool. The homepage hero always runs at the display's full rate; pages
 * with big panels are calm scenes where 30 frames a second looks the same; after a while without
 * any input, or in a window without focus, the calm pages slow down further. A camera glide (a new
 * page, the scroll journey) always runs at the full rate, so movement never stutters.
 */
export interface PaceSettings {
  /** Frames per second while the visitor is active; 0 = every display frame. */
  fps: number;
  /** Frames per second after IDLE_AFTER_S seconds without input, or without window focus. */
  idleFps: number;
  /** Share of the tier's pixel ratio (big panels blur what is under them anyway). */
  resolution: number;
}

export const PACE: Record<SceneMode, PaceSettings> = {
  hero: { fps: 0, idleFps: 0, resolution: 1 },
  composing: { fps: 0, idleFps: 0, resolution: 1 },
  page: { fps: 30, idleFps: 20, resolution: 1 },
  workspace: { fps: 30, idleFps: 20, resolution: 0.85 },
};

/** Seconds without pointer, key, scroll or touch input before the scene counts as idle. */
export const IDLE_AFTER_S = 8;
/** The hero in a window without focus, with nobody moving over it: half rate. */
export const UNFOCUSED_FPS = 30;
/** A frame may come this much early (ms) and still count: display frames are not exact. */
export const PACE_SLACK_MS = 4;

export interface PaceState {
  mode: SceneMode;
  /** The camera or the journey is still gliding toward its target. */
  settling: boolean;
  /** Seconds since the last pointer, key, scroll or touch input. */
  idleSeconds: number;
  /** The window has focus. */
  focused: boolean;
}

/** Milliseconds between drawn frames; 0 = draw on every display frame. */
export function frameInterval(s: PaceState): number {
  if (s.settling) return 0;
  const pace = PACE[s.mode];
  const idle = s.idleSeconds >= IDLE_AFTER_S;
  let fps: number;
  if (pace.fps === 0) fps = !s.focused && idle ? UNFOCUSED_FPS : 0;
  else fps = idle || !s.focused ? pace.idleFps : pace.fps;
  return fps > 0 ? 1000 / fps : 0;
}

/** Whether a display frame `sinceMs` after the last drawn one should be drawn. */
export function frameDue(sinceMs: number, intervalMs: number): boolean {
  return intervalMs <= 0 || sinceMs >= intervalMs - PACE_SLACK_MS;
}

/**
 * Canvas pixel ratio for a page kind: the tier's ratio times the mode's share, never below 1 on a
 * dense screen (so the meadow between panels stays crisp) and never below the tier's own ratio
 * times 0.75.
 */
export function pacedPixelRatio(tierRatio: number, mode: SceneMode, devicePixelRatio: number): number {
  const share = PACE[mode].resolution;
  if (share >= 1) return tierRatio;
  const floor = Math.max(tierRatio * 0.75, Math.min(1, devicePixelRatio));
  return Math.min(tierRatio, Math.max(floor, tierRatio * share));
}
