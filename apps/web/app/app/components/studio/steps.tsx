import { type ComponentType, type LazyExoticComponent, lazy } from "react";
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

type Loaded = Record<keyof StepParts, ComponentType | LazyExoticComponent<ComponentType>>;

const Nothing = () => null;

/** The steps after the questions are fetched when the step before them is open. Offline they wait. */
function later(load: () => Promise<StepParts>): Loaded & { load: () => Promise<StepParts> } {
  const part = (key: keyof StepParts) =>
    lazy(async () => ({ default: (await patiently(load))[key] ?? Nothing }));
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
