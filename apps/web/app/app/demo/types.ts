import type { PreviewModel } from "~/components/phone/types";

/**
 * Example data for the front-end demo (handoff section 9: label it as an example). Each scenario
 * is one data file in demo/scenarios/. Nothing here talks to a server; when the site is connected,
 * the same shapes are filled from the Compass, Research and Spec APIs instead.
 */

export type QuestionKind = "choose_one" | "pick_many";

export interface DemoOption {
  id: string;
  label: string;
  hint?: string;
  recommended?: boolean;
}

export interface DemoQuestion {
  id: string;
  /** Theme the question belongs to ("Who uses it"); questions of one group show together. */
  group: string;
  prompt: string;
  /** "Why am I being asked this?" */
  why: string;
  kind: QuestionKind;
  options: DemoOption[];
  /** After this answer, this many blocks of the preview screen are visible. */
  reveal: number;
  /** Which preview screen to show after this answer. */
  screen?: string;
}

export interface BriefRow {
  label: string;
  value: string;
  /** We decided this for the person; they can change it before approving. */
  assumed?: boolean;
  /**
   * The question this row reflects. When the person answered it themselves, the row shows their
   * answer in plain words; when "You decide" answered it, the row keeps `value` and is marked
   * "We assumed".
   */
  from?: string;
}

export interface BriefSection {
  id: string;
  title: string;
  rows: BriefRow[];
}

export type ResearchEventKind = "plan" | "search" | "read" | "finding" | "confirm" | "done";

export interface ResearchEvent {
  /** Milliseconds after research starts (the demo plays them in this order). */
  at: number;
  kind: ResearchEventKind;
  text: string;
  /** Plain description of the kind of source, never a link in the demo. */
  source?: string;
  /** For the "plan" event: the checks research will make, one short phrase each. */
  items?: string[];
  /** For a "confirm" event: the two answers offered (default "Yes, include it" / "Leave it out"). */
  choices?: string[];
}

export interface PlanScreen {
  id: string;
  name: string;
  purpose: string;
  /** A preview screen id from the scenario's preview model, when one exists. */
  preview?: string;
}

export interface PlanModel {
  summary: string;
  areas: { id: string; name: string; who: string; screens: PlanScreen[] }[];
  journeys: { name: string; steps: string[] }[];
  data: { name: string; fields: string[] }[];
  buildOrder: string[];
}

export interface Scenario {
  id: string;
  /** Short label for chips and project cards ("Table ordering"). */
  title: string;
  /** The example idea, as a person would type it. */
  idea: string;
  /** Words that make the demo pick this scenario for a typed idea. */
  keywords: string[];
  preview: PreviewModel;
  /** The phone on the homepage shows this screen. */
  heroScreen: string;
  questions: DemoQuestion[];
  brief: BriefSection[];
  research: ResearchEvent[];
  plan: PlanModel;
}
