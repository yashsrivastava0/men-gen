import type {
  Activity,
  Answer,
  Batch,
  BriefDoc,
  BuildFile,
  BuildTask,
  CardOption,
  Drawing,
  Engine,
  Fact,
  PackageView,
  PlanDoc,
  ResearchResult,
  SizeId,
  Sketch,
  Topic,
  UnderstoodItem,
} from "~/session/types";

/**
 * A recorded example: everything our agents asked, wrote and found for one idea, ready to be played
 * again (session/director.ts). Most come from real saved runs of the agents
 * (scripts/recordings/build_recordings.py); the restaurant and two others are written by hand. The page
 * always says which, and always carries the word "Example".
 */
export interface Recording extends RecordingCard {
  interview: RecordedInterview;
  brief: Omit<BriefDoc, "version" | "hash">;
  research: RecordedResearch;
  /** The approval page of the complete package; without it the Brief is shown as a document. */
  package?: PackageView;
  plan: Omit<PlanDoc, "version" | "hash">;
  /** Big apps only: what Spec asks before it plans the screens. */
  releases?: { first: { id: string; name: string }[]; later: { id: string; name: string; why?: string }[] };
  /** Only one example has code; the others end with the approved plan. */
  build: RecordedBuild | null;
  /** How long the real run took, in seconds, where it was measured. */
  took: { idea?: number; next?: number; brief?: number; research?: number; plan?: number };
}

/** What a list, a card or the homepage needs. Small, and loaded with the page. */
export interface RecordingCard {
  slug: string;
  /** The app's name ("Sunrise Yoga"). */
  title: string;
  /** What it is ("Booking app for a yoga studio"). */
  about: string;
  /** The idea as the person typed it. */
  idea: string;
  size: SizeId;
  counts: { screens: number; areas: number; roles: number };
  /** Words that make this the closest example to a typed idea. */
  keywords: string[];
  origin: {
    /** "agents": a saved run of ours; "hand": written by us to show the journey. */
    by: "agents" | "hand";
    /** ISO date of the run. */
    on: string;
    /** One plain sentence for the "Example" note. */
    note: string;
  };
  /**
   * The drawn screens. The card carries the three or four the homepage and the interview show; the
   * recording may carry its own `drawing` with those and all the others, and then that one counts.
   */
  drawing: Drawing;
}

export interface RecordedInterview {
  /** Questions asked for this size, about. */
  about: number;
  understood: { items: UnderstoodItem[]; unclear: string[] };
  batches: Batch[];
  /** What the person answered, by card id. */
  answers: Record<string, Answer>;
  /** The phone before the first answer. */
  start: Sketch;
  /** The phone after each answer, by card id. Cards without one change nothing on it. */
  sketches: Record<string, Sketch>;
  /** What "Show me others" gives, by card id (look questions). */
  otherLooks?: Record<string, CardOption[]>;
  /** "Your app so far", in the order the page lists it. */
  soFar: RecordedSoFar[];
  /** Topics that stay open until a question closes them. */
  open: { text: string; until: string }[];
}

export interface RecordedSoFar {
  id: string;
  label: string;
  value: string | string[];
  source: "you" | "assumed" | "typical";
  /** Shown from the start, or once this question is answered. */
  after: "idea" | string;
}

export interface RecordedResearch {
  topics: Topic[];
  facts: Fact[];
  /** What was searched and read, in order. */
  activities: Activity[];
  counts: { searches: number; pages: number; facts: number };
  result: ResearchResult;
}

export interface RecordedBuild {
  tasks: Omit<BuildTask, "state">[];
  files: (Omit<BuildFile, "state" | "text"> & { text: string })[];
  checks: { afterTask: string; name: string; text: string }[];
  /** The screens of the preview model that become real, by task id. */
  ready: Record<string, string>;
  /** The order the engines run in. */
  engines: Engine[];
  /**
   * What a tap does when someone tries the finished app: block `block` of screen `from` (and, in a tab
   * bar or a row of chips, its item `item`) opens screen `to`.
   */
  links: { from: string; block: number; item?: number; to: string }[];
}
