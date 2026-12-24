import { create } from "zustand";
import type { Situation } from "./screens";

/**
 * What the person picked on the build page: which screen, which file, app or code. Null means "whatever
 * is being worked on now". The left column and the stage share it; nothing here is saved.
 */
interface Bench {
  view: "app" | "code" | null;
  screen: string | null;
  file: string | null;
  situation: Situation;
  /** While the data is built the phone lies on its face; the person turned it back. */
  front: boolean;
  /** Switches and chips tapped in the app, by screen and part. */
  touched: Record<string, boolean | number>;
  pick: (patch: Partial<Omit<Bench, "pick" | "clear">>) => void;
  clear: () => void;
}

const NOTHING = {
  view: null,
  screen: null,
  file: null,
  situation: "usual",
  front: false,
  touched: {},
} as const;

export const useBench = create<Bench>()((set) => ({
  ...NOTHING,
  // another screen comes with its own code
  pick: (patch) => set("screen" in patch ? { file: null, ...patch } : patch),
  clear: () => set(NOTHING),
}));
