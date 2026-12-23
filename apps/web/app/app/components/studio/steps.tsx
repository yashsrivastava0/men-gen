import { type ComponentType, lazy, useState } from "react";
import { warmCode } from "~/components/code/Code";
import * as Questions from "~/components/questions";
import { patiently } from "~/lib/online";
import type { Step } from "~/session/types";

/**
 * What a step brings to the page. One rule for all of them: the left column holds what we need from the
 * person, the stage holds the thing itself.
 */
export interface StepParts {
  /** In the conversation, after the words that open the step: things to check, choices, progress. */
  Side?: ComponentType;
  /** Under the conversation, always in view: the question, the approval. */
  Dock?: ComponentType;
  /** The stage. It fills the area it is given and places the phone with a <PhoneSlot>. */
  Main: ComponentType;
}

type Loaded = Record<keyof StepParts, ComponentType>;

const Nothing = () => null;

/** Picks once: what is shown later in the same place would start anew. */
function Picked({ pick }: { pick: () => ComponentType }) {
  const [Part] = useState(pick);
  return <Part />;
}

/**
 * The steps after the questions are fetched when the step before them is open; then they stand there at
 * once. Otherwise the page shows that they are on their way (StageWait). Offline they wait.
 */
function later(fetch: () => Promise<StepParts>): Loaded & { load: () => Promise<StepParts> } {
  let here: StepParts | null = null;
  const load = async () => {
    here = await fetch();
    return here;
  };
  const part = (key: keyof StepParts) => {
    const coming = lazy(async () => ({ default: (await patiently(load))[key] ?? Nothing }));
    const pick = () => (here ? (here[key] ?? Nothing) : coming);
    return () => <Picked pick={pick} />;
  };
  return { Side: part("Side"), Dock: part("Dock"), Main: part("Main"), load };
}

const questions: StepParts = Questions;

export const PARTS: Record<Step, Loaded & { load?: () => Promise<StepParts> }> = {
  questions: {
    Side: questions.Side ?? Nothing,
    Dock: questions.Dock ?? Nothing,
    Main: questions.Main,
  },
  brief: later(() => import("~/components/brief")),
  research: later(() => import("~/components/research")),
  plan: later(() => import("~/components/plan")),
  build: later(() => {
    warmCode();
    return import("~/components/build");
  }),
};
