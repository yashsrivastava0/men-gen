import type { PreviewScreen } from "~/components/phone/types";
import facts from "./facts.json";

/** One of an example's apps, with the screen that stands for it. */
export interface AppFact {
  id: string;
  name: string;
  kind: "phone" | "web";
  /** Its screens in the first version. */
  screens: number;
  screen: PreviewScreen;
}

/**
 * What the homepage says about an example. Every number is read from its recording:
 * tests/unit/home-facts.test.ts writes facts.json and checks it, so the page does not load the recordings
 * for a few numbers.
 */
export interface ExampleFacts {
  slug: string;
  /** Questions that were answered. */
  questions: number;
  /** Screens in the first version, and those that wait. */
  screens: number;
  later: number;
  areas: number;
  roles: number;
  /** Pages the research read. */
  pages: number;
  /** The apps of the first version; one that waits as a whole is not among them. */
  apps: AppFact[];
}

export interface CompanyFacts {
  /** Something research suggested and the plan took over, with the pages it comes from. */
  decision: { text: string; why: string; sources: { site: string; url: string; label: string }[] };
  approvals: { gate: "brief" | "plan"; version: number; hash: string }[];
  /** What the plan itself says is not settled. */
  open: string;
}

export const EXAMPLES = facts.examples as unknown as readonly ExampleFacts[];
export const COMPANY = facts.company as CompanyFacts;
