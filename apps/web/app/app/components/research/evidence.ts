import { create } from "zustand";

/**
 * The thread between a suggestion and the findings behind it. Pointing at one side picks out the other;
 * a tap goes there. Each side only knows this store, not the other side. Nothing here is saved.
 */
interface EvidenceLink {
  /** The suggestion being pointed at. */
  change: string | null;
  /** The finding being pointed at. */
  fact: string | null;
  /** Asked to go to the findings of a suggestion. A new object each time, so asking twice works. */
  toFacts: { change: string } | null;
  /** Asked to go to a suggestion. */
  toChange: { change: string } | null;
  pointChange: (change: string | null) => void;
  pointFact: (fact: string | null) => void;
  showFacts: (change: string) => void;
  showChange: (change: string) => void;
  clear: () => void;
}

const NOTHING = { change: null, fact: null, toFacts: null, toChange: null };

export const useEvidence = create<EvidenceLink>()((set) => ({
  ...NOTHING,
  pointChange: (change) =>
    set((s) => {
      // what a tap asked for stays: the focus leaves the suggestion when its list closes
      if (change === null && s.toFacts) return s;
      return { change, toFacts: s.toFacts?.change === change ? s.toFacts : null };
    }),
  pointFact: (fact) => set({ fact }),
  showFacts: (change) => set({ change, fact: null, toFacts: { change } }),
  showChange: (change) => set({ change, fact: null, toChange: { change } }),
  clear: () => set(NOTHING),
}));
