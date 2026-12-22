import type { Phase } from "~/lib/phase";
import type { SceneMode } from "~/state/ui";

/** How much the background may draw. "auto" measures the first frames and steps down if slow. */
export type SceneQuality = "auto" | "low" | "medium" | "high";

export interface MeadowSceneOptions {
  canvas: HTMLCanvasElement;
  phase: Phase;
  mode: SceneMode;
  /** The visitor asked for reduced motion: draw one still frame and stop. */
  reducedMotion: boolean;
  quality: SceneQuality;
  /** Freeze the scene clock at this many seconds (deterministic screenshots, ?freeze=). */
  freezeAt?: number;
  /** Called once, after the first frame is on screen (the still poster then fades out). */
  onFirstFrame?: () => void;
}

/**
 * The living meadow behind every page (ADR 0019: Three.js, WebGL 2, outside React).
 * The React side only calls these methods; it never reaches into the scene.
 */
export interface MeadowScene {
  /** Glide to another light of the day (about 2.5 s; instant when reduced motion is on). */
  setPhase(phase: Phase): void;
  /** Re-frame the camera and the light for a kind of page. */
  setMode(mode: SceneMode): void;
  /** 0..1 progress of the homepage scroll journey. */
  setJourney(progress: number): void;
  /** Pointer position, -1..1 on both axes (0,0 is the centre); null when it leaves the window. */
  setPointer(x: number | null, y: number | null): void;
  /** Stop drawing (tab hidden) or start again. */
  setPaused(paused: boolean): void;
  /**
   * The visitor did something (a key, a scroll, a touch; pointer moves arrive through setPointer):
   * calm pages that slowed down while idle go back to their normal pace (app/scene/pace.ts).
   */
  wake(): void;
  /** Whether the window has focus; without it, calm pages draw less often. */
  setFocused(focused: boolean): void;
  /** CSS pixel size of the canvas; the scene picks its own pixel ratio. */
  resize(width: number, height: number): void;
  dispose(): void;
  /** The quality the scene settled on (for diagnostics and tests). */
  readonly quality: Exclude<SceneQuality, "auto">;
}
