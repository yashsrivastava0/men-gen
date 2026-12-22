import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Phase, TimeMode } from "~/lib/phase";

/**
 * How the meadow frames the page:
 * - hero: the homepage first screen (wide sky, phone in the middle)
 * - composing: the person is typing on the homepage (phone moves to its side)
 * - workspace: the signed-in workspace (calmer, softer light behind the panels)
 * - page: any other page (sign-in, projects, not found)
 */
export type SceneMode = "hero" | "composing" | "workspace" | "page";

/**
 * What is drawn behind the pages: the living meadow (Three.js, drawn in code), or the owner's
 * reference picture from ChatGPT's prototype brought to life (only when it has been imported).
 */
export type Background = "meadow" | "reference";

export interface UiState {
  /** Follow the clock, or a fixed light the visitor picked. Saved in this browser. */
  timeMode: TimeMode;
  /** The light in force now (resolved from timeMode, or from ?tod=). */
  phase: Phase;
  /** The idea typed on the homepage; kept through sign-in. */
  draftIdea: string;
  /** Example sign-in state for the front-end demo (no real account, no password). */
  signedIn: boolean;
  userName: string;
  sceneMode: SceneMode;
  /** 0..1 progress of the homepage scroll journey; the camera moves with it. */
  journey: number;
  /** Living meadow or the reference picture. Saved in this browser; ?background= overrides. */
  background: Background;
  setTimeMode: (mode: TimeMode) => void;
  setPhase: (phase: Phase) => void;
  setDraftIdea: (idea: string) => void;
  signIn: (name?: string) => void;
  signOut: () => void;
  setSceneMode: (mode: SceneMode) => void;
  setJourney: (progress: number) => void;
  setBackground: (background: Background) => void;
}

const savedUi = createJSONStorage<Partial<UiState>>(() => localStorage);

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      timeMode: "auto",
      phase: "day",
      draftIdea: "",
      signedIn: false,
      userName: "",
      sceneMode: "hero",
      journey: 0,
      background: "meadow",
      setTimeMode: (timeMode) => set({ timeMode }),
      setPhase: (phase) => set({ phase }),
      setDraftIdea: (draftIdea) => set({ draftIdea }),
      signIn: (name) => set({ signedIn: true, userName: name?.trim() || "You" }),
      signOut: () => set({ signedIn: false, userName: "" }),
      setSceneMode: (sceneMode) => set({ sceneMode }),
      setJourney: (journey) => set({ journey: Math.min(1, Math.max(0, journey)) }),
      setBackground: (background) => set({ background }),
    }),
    {
      name: "mobigen-ui",
      // Writes are dropped until the saved state has loaded: persist writes on every set(), and
      // effects (phase, scene mode) run before the root's rehydrate, which would otherwise save
      // the defaults over the visitor's sign-in and typed idea. Hydration's own set skips storage.
      storage: {
        getItem: (name) => savedUi?.getItem(name) ?? null,
        setItem: (name, value) => {
          if (useUi.persist.hasHydrated()) savedUi?.setItem(name, value);
        },
        removeItem: (name) => savedUi?.removeItem(name),
      },
      // Pre-rendered pages are built with the defaults; the saved state is loaded after React
      // hydrates (root.tsx calls rehydrate), so the first client render matches the HTML.
      skipHydration: true,
      partialize: (s) => ({
        timeMode: s.timeMode,
        draftIdea: s.draftIdea,
        signedIn: s.signedIn,
        userName: s.userName,
        background: s.background,
      }),
    },
  ),
);

/**
 * True once the saved state (sign-in, the typed idea, the chosen light) has been loaded.
 * Wait for it before deciding anything from that state, for example a redirect.
 */
export function useUiReady(): boolean {
  return useSyncExternalStore(
    (onChange) => useUi.persist.onFinishHydration(onChange),
    () => useUi.persist.hasHydrated(),
    () => false,
  );
}
