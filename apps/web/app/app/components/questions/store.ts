import { motionValue } from "motion/react";
import { create } from "zustand";
import type { Drawn, Look, SizeId } from "~/session/types";
import type { TalkNeeds } from "./fit";

/**
 * What the question on the left, the conversation above it and the stage on the right tell each other.
 * Nothing here is saved: a refresh starts at the first blank question.
 */
interface Asking {
  /** The size the pointer or the focus is on; its screens spread out behind the phone. */
  size: SizeId | null;
  /** A look the person points at; the big phone wears it meanwhile. */
  look: Look | null;
  /** A look option of Compass's the person points at; the big picture wears it meanwhile. */
  drawn: Drawn | null;
  /** The question on the card. */
  cardId: string | null;
  /** How the person came to it: from which side (1 is on, -1 is back), and how often they moved. */
  turn: { way: 1 | -1; count: number };
  /** The whole group is open on the stage. */
  all: boolean;
  /** The conversation has the column for a moment; the question waits as one line under it. */
  reading: boolean;
  /** The sent answer that is being changed. */
  editing: string | null;
  /** The last thing said when the person went on to another question: they have read it. */
  heard: string | null;
  /** What the conversation asks of the column. */
  needs: TalkNeeds;
}

/** How tall the line for older things is, above the question. */
export const LINE = 32;

const START: Asking = {
  size: null,
  look: null,
  drawn: null,
  cardId: null,
  turn: { way: 1, count: 0 },
  all: false,
  reading: false,
  editing: null,
  heard: null,
  needs: { least: LINE + 20, nice: 0, must: 0 },
};

export const useAsking = create<Asking>()(() => START);

export const asking = {
  set: (patch: Partial<Asking>) => useAsking.setState(patch),
  /** The page is left, or the interview is over. */
  clear: () => useAsking.setState(START),
  /** Opens a sent answer to change it, in the conversation. */
  edit: (cardId: string) => useAsking.setState({ editing: cardId, reading: true, all: false }),
  /** Back to the question. */
  back: () => useAsking.setState({ reading: false, editing: null, all: false }),
};

/**
 * How far everything above the buttons still is from its place. When a question is taller or shorter
 * than the one before, the question and the conversation glide together, by a transform; the buttons and
 * the text box stay where they are.
 */
export const lift = motionValue(0);
