import { createContext, useContext } from "react";
import { create } from "zustand";
import type { PreviewModel } from "~/components/phone/types";
import type { Step } from "~/session/types";

/** Small things the parts of one project's page tell each other. Nothing here is saved. */
interface Desk {
  /** The words or the line the next message is about, picked in a document. */
  about: string | null;
  /** On a narrow window: the conversation is open over the page. */
  talking: boolean;
  /** The stage cannot be shown: nobody can say yes to what they cannot see. */
  unseen: boolean;
  setUnseen: (unseen: boolean) => void;
  setAbout: (about: string | null) => void;
  setTalking: (talking: boolean) => void;
  /** Ask about something: opens the conversation and puts the cursor in the text box. */
  ask: (about: string) => void;
  /** Grows with every `ask`, so the text box knows when to take the focus. */
  asked: number;
  clear: () => void;
}

export const useDesk = create<Desk>()((set) => ({
  about: null,
  talking: false,
  unseen: false,
  asked: 0,
  setUnseen: (unseen) => set({ unseen }),
  setAbout: (about) => set({ about }),
  setTalking: (talking) => set({ talking }),
  ask: (about) => set((s) => ({ about, talking: true, asked: s.asked + 1 })),
  clear: () => set({ about: null, talking: false }),
}));

/** What every step needs to know about the page it is on. */
export interface Page {
  /** The person's app as it is drawn everywhere: their name for it, their colours. */
  model: PreviewModel;
  /** The step on the page now (the project itself may be further). */
  step: Step;
  /** The address of a step. */
  to: (step: Step) => string;
  /** Laid out for a phone. */
  narrow: boolean;
  /** A finished example: everything can be read, nothing decided. */
  readOnly: boolean;
}

export const PageContext = createContext<Page | null>(null);

export function usePage(): Page {
  const page = useContext(PageContext);
  if (!page) throw new Error("usePage: not inside a project's page");
  return page;
}

export const useAppModel = (): PreviewModel => usePage().model;
