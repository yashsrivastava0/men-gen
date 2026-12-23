import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Platform } from "~/components/phone/types";
import { keptStorage } from "~/lib/keep";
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
  /** They chose it themselves; until then the homepage may let the evening fall. Saved in this browser. */
  lightChosen: boolean;
  /** The light in force now: the visitor's choice, or a ?tod= in the address. */
  phase: Phase;
  /** The visitor paused the meadow (the pause button beside the sun and moon). Saved in this browser. */
  motionPaused: boolean;
  /** iPhone or Android, chosen on the homepage or in the workspace; previews picture that phone. */
  platform: Platform;
  /** The idea typed on the homepage; kept through sign-in. */
  draftIdea: string;
  /** Example sign-in state for the front-end demo (no real account, no password). */
  signedIn: boolean;
  userName: string;
  /** The person asked to be told by the browser when it is their turn (lib/notify.ts). */
  tellMe: boolean;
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
  setTellMe: (tellMe: boolean) => void;
  setSceneMode: (mode: SceneMode) => void;
  /** A gust of wind crosses the meadow: something was approved. */
  gust: () => void;
}

type SavedUi = Pick<
  UiState,
  "light" | "lightChosen" | "motionPaused" | "platform" | "draftIdea" | "signedIn" | "userName" | "tellMe"
>;

/** Only what is what it should be: something saved by another version must not break the page. */
function readUi(saved: unknown): Partial<SavedUi> {
  const s = (typeof saved === "object" && saved !== null ? saved : {}) as Record<string, unknown>;
  return {
    ...(s.light === "day" || s.light === "night" ? { light: s.light } : {}),
    // saved before this was kept: night can only have been chosen
    ...(s.lightChosen === true || s.light === "night" ? { lightChosen: true } : {}),
    ...(typeof s.motionPaused === "boolean" ? { motionPaused: s.motionPaused } : {}),
    ...(s.platform === "ios" || s.platform === "android" ? { platform: s.platform } : {}),
    ...(typeof s.draftIdea === "string" ? { draftIdea: s.draftIdea } : {}),
    ...(typeof s.signedIn === "boolean" ? { signedIn: s.signedIn } : {}),
    ...(typeof s.userName === "string" ? { userName: s.userName } : {}),
    ...(typeof s.tellMe === "boolean" ? { tellMe: s.tellMe } : {}),
  };
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      light: "day",
      lightChosen: false,
      phase: "day",
      motionPaused: false,
      platform: "ios",
      draftIdea: "",
      signedIn: false,
      userName: "",
      tellMe: false,
      sceneMode: "hero",
      gusts: 0,
      setLight: (light) => set({ light, lightChosen: true }),
      setPhase: (phase) => set({ phase }),
      setMotionPaused: (motionPaused) => set({ motionPaused }),
      setPlatform: (platform) => set({ platform }),
      setDraftIdea: (draftIdea) => set({ draftIdea }),
      signIn: (name) => set({ signedIn: true, userName: name?.trim() || "You" }),
      signOut: () => set({ signedIn: false, userName: "" }),
      setTellMe: (tellMe) => set({ tellMe }),
      setSceneMode: (sceneMode) => set({ sceneMode }),
      gust: () => set((s) => ({ gusts: s.gusts + 1 })),
    }),
    {
      name: "mobigen-ui",
      // nothing is written before the saved state has loaded, or when the browser refuses (lib/keep.ts)
      storage: keptStorage<SavedUi>((): boolean => useUi.persist.hasHydrated()),
      migrate: (saved) => readUi(saved) as SavedUi,
      merge: (saved, current) => ({ ...current, ...readUi(saved) }),
      // Pre-rendered pages are built with the defaults; the saved state is loaded after React
      // hydrates (root.tsx calls rehydrate), so the first client render matches the HTML.
      skipHydration: true,
      partialize: (s): SavedUi => ({
        light: s.light,
        lightChosen: s.lightChosen,
        motionPaused: s.motionPaused,
        platform: s.platform,
        draftIdea: s.draftIdea,
        signedIn: s.signedIn,
        userName: s.userName,
        tellMe: s.tellMe,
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
