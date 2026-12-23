import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Platform } from "~/components/phone/types";
import type { Phase } from "~/lib/phase";

/**
 * How the meadow frames the page:
 * - hero: the homepage first screen (wide sky, phone in the middle)
 * - composing: the person is typing on the homepage (phone moves to its side)
 * - workspace: a project, the projects list, settings (out of focus behind the paper, and at rest)
 * - page: any other page (sign-in, projects, not found)
 */
export type SceneMode = "hero" | "composing" | "workspace" | "page";

export interface UiState {
  /** The light the visitor chose with the sun and moon button. Saved in this browser. */
  light: Phase;
  /** The light in force now: the visitor's choice, or a ?tod= in the address. */
  phase: Phase;
  /** The visitor paused the meadow (the pause button beside the sun and moon). */
  motionPaused: boolean;
  /** iPhone or Android, chosen on the homepage or in the workspace; previews picture that phone. */
  platform: Platform;
  /** The idea typed on the homepage; kept through sign-in. */
  draftIdea: string;
  /** Example sign-in state for the front-end demo (no real account, no password). */
  signedIn: boolean;
  userName: string;
  sceneMode: SceneMode;
  /** How many gusts of wind were asked for; the meadow blows once for each (components/scene). */
  gusts: number;
  setLight: (light: Phase) => void;
  setPhase: (phase: Phase) => void;
  setMotionPaused: (paused: boolean) => void;
  setPlatform: (platform: Platform) => void;
  setDraftIdea: (idea: string) => void;
  signIn: (name?: string) => void;
  signOut: () => void;
  setSceneMode: (mode: SceneMode) => void;
  /** A gust of wind crosses the meadow: something was approved. */
  gust: () => void;
}

const savedUi = createJSONStorage<Partial<UiState>>(() => localStorage);

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      light: "day",
      phase: "day",
      motionPaused: false,
      platform: "ios",
      draftIdea: "",
      signedIn: false,
      userName: "",
      sceneMode: "hero",
      gusts: 0,
      setLight: (light) => set({ light }),
      setPhase: (phase) => set({ phase }),
      setMotionPaused: (motionPaused) => set({ motionPaused }),
      setPlatform: (platform) => set({ platform }),
      setDraftIdea: (draftIdea) => set({ draftIdea }),
      signIn: (name) => set({ signedIn: true, userName: name?.trim() || "You" }),
      signOut: () => set({ signedIn: false, userName: "" }),
      setSceneMode: (sceneMode) => set({ sceneMode }),
      gust: () => set((s) => ({ gusts: s.gusts + 1 })),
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
        light: s.light,
        platform: s.platform,
        draftIdea: s.draftIdea,
        signedIn: s.signedIn,
        userName: s.userName,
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
