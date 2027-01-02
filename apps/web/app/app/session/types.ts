import type { PreviewModel } from "~/components/phone/types";
import type { SecondYes } from "./second-yes";

/**
 * The shared language of a project's page (docs/frontend/WEBSITE-V5.md, "One event log").
 *
 * A project is a log of events. `reduce` (reducer.ts) folds the log into one `ProjectState`, and every
 * screen is drawn from that state. The same events come from a recorded example (director.ts) or from
 * the live agents (live/*.ts), so a screen never knows, and never asks, which one it is showing.
 *
 * Names here are the website's own plain words. Each live adapter translates one agent's names into them.
 */

// ---- the five steps -----------------------------------------------------------------------------

export const STEPS = ["questions", "brief", "research", "plan", "build"] as const;
export type Step = (typeof STEPS)[number];

/** What a person approves: the Brief, the Plan (the full spec) and how the app looks. */
export type Gate = "brief" | "plan" | "look";

export type SizeId = "small" | "medium" | "large";

/** Where a piece of information came from. Every line of a document can say so. */
export type Source = "you" | "file" | "assumed" | "typical" | "suggested" | "researched";

/** An approval names exactly what was approved: the version and the document's SHA-256. */
export interface Approval {
  gate: Gate;
  version: number;
  hash: string;
  /** Epoch milliseconds. */
  at: number;
  /** Who approved it, when known ("You"). */
  by: string;
}

// ---- questions ------------------------------------------------------------------------------------

export type CardType =
  /** Pick one of the options. */
  | "choose_one"
  /** Pick any number. */
  | "pick_many"
  /** Put the options in order, the most important first. */
  | "rank"
  /** Answer in your own words. */
  | "open"
  /** Pick a look; each option carries a small picture (`look`). */
  | "look"
  /** Yes or no, or a short confirmation. */
  | "confirm"
  /** A few short fields at once. */
  | "form"
  /** Add a file or a link. */
  | "file"
  /** Every feature gets "first version", "later" or "no". */
  | "features";

export interface CardOption {
  id: string;
  label: string;
  /** One short line under the label. */
  description?: string;
  /** We would pick this one; `reason` says why. */
  suggested?: boolean;
  reason?: string;
  /** For `look` cards: how the person's own app is drawn in this style. */
  look?: Look;
  /** For `features` cards: the heading the line stands under, and what is chosen beforehand. */
  group?: string;
  choice?: FeatureChoice;
  /** Compass's look options: the parts this one decides; the rest come from other answers. */
  drawing?: LookDrawing;
}

export type FeatureChoice = "first" | "later" | "no";

/** The eight named colours of a look, each "#RRGGBB". */
export interface Palette {
  name?: string;
  ground: string;
  card: string;
  text: string;
  quiet_text: string;
  main: string;
  text_on_main: string;
  second: string;
  text_on_second: string;
  /** Colours for what happened. A palette saved before they existed has none. */
  success?: string;
  warning?: string;
  error?: string;
  notice?: string;
}

export interface StyleLook {
  round: 0 | 1 | 2;
  density: "calm" | "balanced" | "full";
  letters: "plain" | "friendly" | "classic" | "strong";
  dark: boolean;
}

export const MAIN_LAYOUTS = [
  "one_large",
  "list",
  "cards",
  "grid",
  "map",
  "calendar",
  "timeline",
  "board",
  "chart",
  "form",
] as const;
export type MainLayout = (typeof MAIN_LAYOUTS)[number];

/** The person's own main screen with believable content, to draw small in any look. */
export interface MainSketch {
  title: string;
  layout: MainLayout;
  items: { title: string; line?: string; badge?: string }[];
  mainAction: string;
  places: string[];
}

export interface LookDrawing {
  style?: StyleLook;
  palette?: Palette;
  layout?: MainLayout;
}

/** A visual direction, enough to draw the person's own app in it. */
export interface Look {
  accent: string;
  onAccent?: string;
  /** Corners: 0 square, 1 as the phone's default, 2 very round. */
  round?: 0 | 1 | 2;
  /** How full the screens are. */
  density?: "calm" | "balanced" | "full";
  dark?: boolean;
}

export interface CardField {
  id: string;
  label: string;
  placeholder?: string;
}

export interface Card {
  id: string;
  type: CardType;
  question: string;
  /** One line: why we ask. */
  why?: string;
  options: CardOption[];
  /** Open questions: example answers a person can tap. */
  examples?: string[];
  fields?: CardField[];
  /** "Something else": the person may add their own words. */
  allowOther: boolean;
  /** "You decide". */
  allowDecide: boolean;
  allowSkip: boolean;
  /** What "You decide" would choose, in plain words, when we know it before asking. */
  decideAs?: string;
  /** Language of the question ("en", "hi"), for the page's `lang` attribute. */
  language?: string;
  /** One of the questions about the look; they are not counted among the others. */
  lookQuestion?: "style" | "colours" | "main_screen" | "liked_app";
  /** What the options of a look question are drawn on. */
  sketch?: MainSketch;
  /** "Show me others" gives new options. */
  canShowOthers?: boolean;
}

export interface CardGroup {
  id: string;
  title: string;
  cards: Card[];
}

/** Questions that are answered together and sent once. */
export interface Batch {
  id: string;
  groups: CardGroup[];
  /** The last batch: what matters most. */
  closing?: boolean;
}

export interface Progress {
  /** Questions answered so far, before this batch. */
  answered: number;
  /** "of about N"; null once we are past it, so the page never shows "27 of about 27". */
  about: number | null;
}

export type Answer =
  /** Option ids (in order for `rank`), with the person's own words next to them. */
  | { kind: "picks"; ids: string[]; text?: string }
  | { kind: "text"; text: string }
  | { kind: "fields"; values: Record<string, string> }
  /** A `features` card: a choice for every line. */
  | { kind: "choices"; choices: Record<string, FeatureChoice>; text?: string }
  /** "You decide". */
  | { kind: "decide" }
  | { kind: "skip" };

export interface AnswerRecord {
  cardId: string;
  answer: Answer;
  /** The answer in plain words, as the conversation shows it. */
  text: string;
  /** We chose it ("You decide", "Decide the rest"). */
  assumed: boolean;
}

/** "Here is what I understood": one line, editable. */
export interface UnderstoodItem {
  id: string;
  label: string;
  value: string;
  source: Source;
}

/** One line of "Your app so far". */
export interface SoFarRow {
  id: string;
  label: string;
  /** One value, or several short ones shown as a list. */
  value: string | string[];
  source: Source;
  /** The question behind it: tapping the line opens that question again. */
  cardId?: string;
}

/** What the phone shows before the real screens exist. */
export interface Sketch {
  /** A screen of the project's preview model. */
  screenId: string;
  /** Parts drawn in full, counted from the top. The rest is there too, only lighter. */
  reveal: number;
  /** The part the last answer changed (index), lit for a moment. */
  touched?: number;
}

// ---- the Brief ------------------------------------------------------------------------------------

export interface BriefRow {
  id: string;
  label: string;
  value: string | string[];
  /** A second, quieter line. */
  note?: string;
  source: Source;
  /** The person's own words. */
  quote?: string;
  /** The question this line comes from: the line shows the answer. */
  cardId?: string;
  /** The line of "Here is what I understood" it repeats: a correction there shows here. */
  understoodId?: string;
  /** What we assumed, when this line says the same: it is asked on the line, not once more below. */
  assumptionId?: string;
  /** Nobody has said this yet, and the Brief needs it: the line waits to be filled in. */
  missing?: boolean;
  /** A short mark after the value ("First version", "Later"). */
  tag?: string;
  editable: boolean;
  /** Changed since the version before. */
  changed?: boolean;
}

export interface BriefSection {
  id: string;
  title: string;
  /** Long lists of small details start folded. */
  folded?: boolean;
  rows: BriefRow[];
}

export interface Assumption {
  id: string;
  text: string;
  why: string;
  /** What would change if the person says no. */
  effect?: string;
  important: boolean;
  /** Undecided until the person says so. */
  decision?: "keep" | "change";
  /** The person's own version, after "Change". */
  value?: string;
}

export interface BriefScreen {
  id: string;
  name: string;
  purpose: string;
  pattern: ScreenPattern;
  areaId: string;
  /** A drawn screen of the preview model, when one exists. */
  previewId?: string;
}

export interface BriefDoc {
  version: number;
  hash: string;
  title: string;
  oneLine: string;
  sections: BriefSection[];
  /** "Please check": what we assumed, the most important first. */
  assumptions: Assumption[];
  /** Still open: the person has not decided and neither have we. */
  open: { id: string; text: string }[];
  /** What Research will look up. */
  lookup: { id: string; text: string }[];
  /** The screens Compass wrote, so the phone can show sketches of the real ones. */
  screens: BriefScreen[];
  counts: { screens: number; areas: number; roles: number; journeys: number };
  /** Reasons it cannot be approved yet; empty when it can. */
  blockers: string[];
}

// ---- the approval page of the complete package (views/package_models.py) --------------------------

export type Mark = "said" | "usual" | "guess" | "open";

export interface PackageLine {
  label?: string;
  text: string;
  mark: Mark;
  reason?: string;
  /** What goes back with a change; with `action` empty the line cannot be changed. */
  target?: string;
  action?: "" | "change_line" | "assumed" | "answer_open";
  /** Set where the thing itself can be taken out: a kind of person. */
  removeLabel?: string;
}

export interface PackageCheck {
  target: string;
  question: string;
  why?: string;
  answers: { id: string; text: string }[];
  /** The ready answer that counts until the person takes another. */
  proposal?: string;
  answer?: string;
  ownWords?: string;
}

export interface PackageFeature {
  target: string;
  name: string;
  sentence?: string;
  mark: Mark;
  choice: FeatureChoice;
  screens: number;
}

export interface PackageLeftOut {
  target: string;
  what: string;
  kind: "refused" | "later" | "not_picked" | "not_possible";
  why?: string;
  instead?: string;
}

export type LookPartId = "style" | "colours" | "main_screen" | "liked_app";

export interface PackageLookChoice {
  target: LookPartId;
  label: string;
  ownWords?: string;
  strength: "rule" | "wish";
  mark: Mark;
}

export interface PackageLook {
  choices: PackageLookChoice[];
  style?: StyleLook;
  palette?: Palette;
  layout?: MainLayout;
  sketch?: MainSketch;
}

export interface PackageView {
  version: number;
  briefHash: string;
  language: string;
  title: string;
  /** Which parts no model wrote, and the button that writes them again. A failed step is never silent. */
  basicNote?: string;
  redoLabel?: string;
  summary: PackageLine[];
  /** What the preview only pretends (signing in, paying). */
  pretendNote?: string;
  pleaseCheck: PackageCheck[];
  groups: { name: string; features: PackageFeature[] }[];
  leftOut: PackageLeftOut[];
  assumed: PackageLine[];
  youTellUs: PackageLine[];
  /** Places that still say different things after the repair. */
  unsettled?: string[];
  look: PackageLook;
  screens: number;
  features: number;
  size: SizeId;
  sizeFrom: "features" | "user";
}

/** One touch on the approval page (domain/events.py, `PackageAction`). */
export interface PackageChange {
  action:
    | "set_feature"
    | "answer_check"
    | "assumed"
    | "answer_open"
    | "change_line"
    | "change_look"
    | "set_size"
    | "redo_basic"
    | "remove_person";
  target?: string;
  value?: string;
  text?: string;
}

// ---- research -------------------------------------------------------------------------------------

export type TopicState = "waiting" | "checking" | "covered" | "partly" | "not_found" | "dropped";

export interface Topic {
  id: string;
  label: string;
  /** What it helps decide ("Features", "Rules", "Screens"). */
  helps?: string;
  state: TopicState;
  /** Details found, of those needed. */
  filled: number;
  needed: number;
}

/** How well a fact is supported. "official" can still be a company describing itself. */
export type Evidence = "official" | "several" | "one" | "unchecked";

export interface Fact {
  id: string;
  topicId: string;
  /** A short title, true while research runs. */
  label: string;
  /** The full statement, once the result is saved. */
  claim?: string;
  site?: string;
  url?: string;
  /** ISO date the page was published, when it says so. */
  published?: string;
  evidence: Evidence;
  state: "checking" | "checked" | "set_aside";
}

/** The one thing research is doing now, in its own words. */
export interface Activity {
  kind: "search" | "read" | "check";
  text: string;
  site?: string;
  topicId?: string;
}

export interface ResearchCounts {
  searches: number;
  pages: number;
  facts: number;
  topicsDone: number;
  topicsTotal: number;
  /** Seconds left, only when the agent says so. */
  secondsLeft?: number;
}

/** "What this changes in your app": a finding turned into a choice. */
export interface ResearchChange {
  id: string;
  kind: "feature" | "screen" | "field" | "state" | "rule" | "check";
  /** What to do, in plain words. */
  text: string;
  why: string;
  /** Facts behind it. */
  factIds: string[];
  /** How common it is ("3 of 8 similar apps"). */
  seen?: string;
  /** What we would do. */
  suggested: "add" | "leave";
  decision?: "add" | "leave";
}

/** Something apps like this one have and the Brief does not name: to read, because no agent takes a yes or no. */
export type ResearchIdea = Pick<ResearchChange, "id" | "kind" | "text" | "factIds" | "seen">;

export interface ResearchResult {
  changes: ResearchChange[];
  ideas?: ResearchIdea[];
  /** Where the web and the Brief disagree; the Brief wins. */
  conflicts: { id: string; text: string }[];
  /** Topics with no answer, said plainly. */
  gaps: { id: string; text: string }[];
  /** How long the real run took, in seconds. */
  seconds: number;
}

// ---- the plan -------------------------------------------------------------------------------------

/** Compass's closed list of screen patterns (structure_patterns.yaml). */
export const SCREEN_PATTERNS = [
  "list",
  "detail",
  "form",
  "dashboard",
  "search",
  "auth",
  "profile",
  "settings",
  "onboarding",
  "checkout",
  "confirmation",
  "status",
  "calendar",
  "map",
  "chat",
  "report",
  "notifications",
] as const;
export type ScreenPattern = (typeof SCREEN_PATTERNS)[number];

export interface PlanApp {
  id: string;
  name: string;
  /** A phone app is drawn in a phone; a web portal in a browser window. */
  kind: "phone" | "web";
}

export interface PlanRole {
  id: string;
  name: string;
  goal?: string;
}

export interface PlanArea {
  id: string;
  appId: string;
  name: string;
  purpose?: string;
  roleIds: string[];
}

export interface ScreenPart {
  name: string;
  text: string;
  /** "must", "should", "could". */
  importance: "must" | "should" | "could";
}

export interface PlanScreen {
  id: string;
  areaId: string;
  name: string;
  purpose: string;
  /** What kind of screen it is. Unknown for a while when our agents plan: they say it at the end. */
  pattern?: ScreenPattern;
  roleIds: string[];
  /** In the first version, or later. */
  release: "first" | "later";
  /** What the screen holds, once written. */
  parts?: ScreenPart[];
  /** What it says when empty, loading, offline and so on. */
  states?: { name: string; text: string }[];
  /** What a person can do here. */
  actions?: string[];
  /** What research added to it. */
  fromResearch?: string[];
  /** The features it serves: when all of them wait for a later version, so does the screen. */
  featureIds?: string[];
  /** A drawn screen of the preview model, when one exists. */
  previewId?: string;
}

export interface JourneyStep {
  text: string;
  screenId?: string;
}

export interface PlanJourney {
  id: string;
  name: string;
  goal?: string;
  roleIds: string[];
  steps: JourneyStep[];
  /** What happens when it goes wrong. */
  exceptions?: string[];
}

export interface PlanData {
  id: string;
  name: string;
  /** In plain words. */
  plain: string;
  fields: string[];
  states: string[];
}

export type Access = "full" | "some" | "none";

/** What Verify found: passed, or needs the person's decision. */
export interface PlanCheck {
  state: "passed" | "needs_you" | "not_run";
  /** `ours`: a gap in our own work, which the person can only know about, not decide. */
  items: { id: string; text: string; where?: string; blocking: boolean; ours?: boolean }[];
  /** What was found in the checker's own words, for whoever builds. */
  details?: string[];
}

/** One file of the plan. Its text is loaded when someone opens it. */
export interface PlanFile {
  path: string;
  /** Approximate length in tokens or lines, for the list. */
  size: number;
}

/** The shape of the plan: known early, while the screens are still being written. */
export interface PlanOutline {
  apps: PlanApp[];
  roles: PlanRole[];
  areas: PlanArea[];
  screens: PlanScreen[];
  journeys: PlanJourney[];
}

export interface PlanDoc extends PlanOutline {
  version: number;
  hash: string;
  summary: string;
  data: PlanData[];
  /** Per area, one entry per role, in the order of `roles`. */
  access: { areaId: string; levels: Access[] }[];
  /** How the plan differs from the Brief, and why. */
  differences: string[];
  /** Differences only a builder can read, as the agent wrote them. */
  differenceDetails?: string[];
  /** To confirm before building, the most important first. */
  confirm: { id: string; about: string; text: string }[];
  risks: { text: string; level: "blocker" | "warning" | "note" }[];
  /** App store rules the plan follows, with the page they come from. */
  storeRules: { store: string; text: string; url?: string }[];
  later: { name: string; why?: string }[];
  /** What research added, in plain words; `id` is the change the person said yes to. */
  added: { id: string; text: string }[];
  /** What the person asked for while reading the plan. */
  notes: string[];
  look: { words: string[]; accent: string; note?: string };
  check: PlanCheck;
  files: PlanFile[];
  /** A plan written as a build book: the person chooses its look before saying yes. */
  book?: SecondYes;
}

/** What Spec is doing. The order is the order of the work. */
export const PLAN_PHASES = ["reading", "outline", "screens", "rules", "checks"] as const;
export type PlanPhase = (typeof PLAN_PHASES)[number];

// ---- the build ------------------------------------------------------------------------------------

/** The coding engines, in the order they run. */
export const ENGINES = ["app", "server", "tests"] as const;
export type Engine = (typeof ENGINES)[number];

export interface BuildTask {
  id: string;
  engine: Engine;
  /** In plain words ("Book a visit"). */
  title: string;
  /** The screen it draws, if it draws one. */
  screenId?: string;
  state: "waiting" | "doing" | "done" | "failed";
}

export type CodeLanguage = "tsx" | "ts" | "json" | "sql" | "md" | "yaml" | "text";

export interface BuildFile {
  path: string;
  engine: Engine;
  taskId: string;
  language: CodeLanguage;
  state: "waiting" | "writing" | "saved";
  text: string;
}

export interface BuildCheck {
  id: string;
  name: string;
  ok: boolean;
  text: string;
}

// ---- work in progress -----------------------------------------------------------------------------

export type WorkKind =
  | "reading_idea"
  | "planning_questions"
  | "writing_brief"
  | "updating_brief"
  | "researching"
  | "planning"
  | "updating_plan"
  | "building"
  | "replying";

export interface Work {
  kind: WorkKind;
  /** Epoch milliseconds. */
  since: number;
  /** How long it usually takes, in seconds (from real runs). */
  usual: readonly [number, number];
  /** It can be stopped, keeping what is done. */
  stoppable: boolean;
  stopped?: boolean;
  /** Examples only: how long this takes here, in seconds, because a recording plays faster. */
  playsIn?: number;
}

// ---- the conversation -----------------------------------------------------------------------------

/** What finished, what starts now, how long it takes and what to do meanwhile. */
export interface Handover {
  to: Step | "server";
  done: string;
  next: string;
  usual?: string;
  meanwhile?: string[];
  /** The page cannot start the next step itself: what it needs, and the command that starts it in a terminal. */
  byHand?: { folder: string; command: string };
}

export type NoticeTone = "info" | "warn" | "error";

export type ChatEntry = {
  id: string;
  at: number;
  /** The step it was said in. */
  step: Step;
  from: "you" | "mobigen";
} & (
  | { kind: "idea"; text: string }
  | { kind: "text"; text: string; about?: string }
  | { kind: "answers"; batchId: string; decidedRest: boolean }
  | { kind: "changed_answer"; cardId: string; text: string }
  | { kind: "understood" }
  | { kind: "notice"; tone: NoticeTone; text: string; command?: StudioCommand; label?: string }
  | { kind: "handover"; handover: Handover }
  | { kind: "approved"; approval: Approval }
);

// ---- events ---------------------------------------------------------------------------------------

export type StudioEventBody =
  | { type: "project.started"; idea: string; title: string }
  | { type: "project.named"; title: string }
  /** The size comes from the finished feature list, on the approval page. */
  | { type: "size.known"; size: SizeId }
  /** The approval page of the complete package; null: there is none, the Brief is shown as before. */
  | { type: "package.ready"; package: PackageView | null }
  | {
      type: "work.started";
      work: WorkKind;
      usual: readonly [number, number];
      stoppable?: boolean;
      playsIn?: number;
    }
  | { type: "work.finished"; work: WorkKind }
  | { type: "work.stopped"; work: WorkKind }
  | { type: "work.resumed"; work: WorkKind }
  | { type: "work.failed"; work: WorkKind; code: string; text: string; retry: boolean }
  | { type: "said"; from: "you" | "mobigen"; text: string; about?: string }
  | { type: "notice"; tone: NoticeTone; text: string; command?: StudioCommand; label?: string }
  | { type: "handover"; handover: Handover }
  | { type: "source.added"; source: ProjectSource }
  // questions
  | { type: "understood"; items: UnderstoodItem[]; unclear: string[] }
  | { type: "understood.corrected"; id: string; value: string }
  | { type: "questions.asked"; batch: Batch; progress: Progress }
  | { type: "question.reworded"; card: Card }
  | { type: "answers.sent"; batchId: string; answers: AnswerRecord[]; decidedRest: boolean }
  | { type: "answer.changed"; record: AnswerRecord }
  | { type: "sofar"; rows: SoFarRow[]; open: string[] }
  | { type: "sketch"; sketch: Sketch }
  // the Brief
  | { type: "brief.ready"; brief: BriefDoc }
  | { type: "brief.changed"; brief: BriefDoc; summary: string }
  /** A version between two others: that there was one, without its text. */
  | { type: "brief.version"; version: number; hash: string; summary: string }
  | { type: "assumption.decided"; id: string; decision: "keep" | "change"; value?: string }
  // approvals
  | { type: "approved"; approval: Approval }
  | {
      type: "approval.refused";
      gate: Gate;
      reason: "old_version" | "blocked" | "not_ready";
      text: string;
    }
  // research
  /** There will be none: it is not connected here, or the person went on without it. */
  | { type: "research.skipped" }
  | { type: "research.planned"; topics: Topic[] }
  | { type: "research.now"; activity: Activity }
  | { type: "research.fact"; fact: Fact }
  | { type: "research.topic"; id: string; state: TopicState; filled?: number }
  | { type: "research.counts"; counts: ResearchCounts }
  /**
   * `facts`: the findings as they were saved, in the place of what was shown while they came in. `topics`: the
   * same for the topics, when what was saved is about other ones than the run went through.
   */
  | { type: "research.finished"; result: ResearchResult; partial: boolean; facts?: Fact[]; topics?: Topic[] }
  | { type: "research.decided"; id: string; decision: "add" | "leave" }
  // the plan
  /** `doing`: what is being done now, more exactly than the phase says it. */
  | { type: "plan.phase"; phase: PlanPhase; doing?: string }
  | { type: "plan.outline"; outline: PlanOutline }
  /** Only for big apps: which features wait for a later version. */
  | {
      type: "plan.releases.asked";
      later: { id: string; name: string; why?: string }[];
      first: { id: string; name: string }[];
    }
  | { type: "plan.releases.chosen"; later: string[] }
  | { type: "plan.screens"; ids: string[] }
  | { type: "plan.ready"; plan: PlanDoc }
  | { type: "plan.changed"; plan: PlanDoc; summary: string }
  // the build (docs/api/build-events.md)
  | { type: "build.started"; tasks: Omit<BuildTask, "state">[]; files: Omit<BuildFile, "state" | "text">[] }
  | { type: "engine.changed"; engine: Engine }
  | { type: "task.started"; id: string }
  | { type: "task.finished"; id: string; ok: boolean }
  | { type: "file.opened"; path: string }
  | { type: "file.delta"; path: string; text: string }
  | { type: "file.saved"; path: string }
  | { type: "check.result"; check: BuildCheck }
  | { type: "preview.ready"; screenId: string }
  | { type: "gate.opened"; gate: Gate; version: number; hash: string }
  | { type: "build.finished"; text: string };

/** Every event has its place in the log and its time; both only grow. */
export type StudioEvent = { seq: number; at: number } & StudioEventBody;

// ---- commands: everything a person can do ----------------------------------------------------------

export type StudioCommand =
  /** New options for a look question. */
  | { type: "other_looks"; cardId: string }
  | ({ type: "package_change" } & PackageChange)
  | { type: "correct"; id: string; value: string }
  /** One batch, sent once. `decideRest`: we answer everything still open and write the Brief. */
  | { type: "send_answers"; batchId: string; answers: Record<string, Answer>; decideRest?: boolean }
  | { type: "change_answer"; cardId: string; answer: Answer }
  | { type: "say"; text: string; about?: string }
  | { type: "add_link"; url: string }
  | { type: "edit_row"; rowId: string; value: string }
  | { type: "decide_assumption"; id: string; decision: "keep" | "change"; value?: string }
  | { type: "decide_change"; id: string; decision: "add" | "leave" }
  | { type: "choose_releases"; later: string[] }
  | { type: "approve"; gate: Gate; version: number; hash: string; acceptBlockers?: boolean; look?: number }
  /** The second yes, before the yes: offers taken or left, questions answered, a look picked. */
  | {
      type: "change_plan";
      hash: string;
      offers: Record<string, boolean>;
      answers: Record<string, string>;
      look?: number;
    }
  /** A change of the plan that stopped half way: the plan from before it, and its yes, again. */
  | { type: "take_back" }
  /** From the finished research to the plan. */
  | { type: "write_plan" }
  | { type: "stop" }
  | { type: "resume" }
  | { type: "retry" }
  | { type: "undo" }
  /** Examples only: show the result now instead of playing the rest. */
  | { type: "skip" };

export type CommandType = StudioCommand["type"];
export type ChangePlan = Extract<StudioCommand, { type: "change_plan" }>;

/** What a change of the plan would cost, said before it starts. `fits`: false when it would be refused. */
export interface ChangeCost {
  fits: boolean;
  text: string;
}

/** A command with the moment it was given; an example project is nothing more than a list of these. */
export interface TimedCommand {
  at: number;
  command: StudioCommand;
}

export type SendResult = { ok: true } | { ok: false; code: string; text: string };

// ---- state ----------------------------------------------------------------------------------------

export interface SentBatch extends Batch {
  /** Null while the batch is still open. */
  sentAt: number | null;
  decidedRest: boolean;
}

/** A file or link the person gave us. */
export interface ProjectSource {
  id: string;
  kind: "file" | "link";
  name: string;
  state: "reading" | "read" | "failed";
}

/** One version of a document, for "what changed" and the record of approvals. */
export interface DocVersion {
  doc: "brief" | "plan";
  version: number;
  hash: string;
  at: number;
  summary: string;
  /** What this version of the Brief said, so that what changed is known line by line, also after a refresh. */
  brief?: BriefDoc;
}

export interface ResearchState {
  status: "running" | "finished" | "partial";
  startedAt: number;
  topics: Topic[];
  facts: Fact[];
  now: Activity | null;
  counts: ResearchCounts;
  result: ResearchResult | null;
}

export interface PlanState {
  phase: PlanPhase;
  doing?: string;
  startedAt: number;
  outline: PlanOutline | null;
  /** Ids of the screens already written. */
  written: string[];
  releases: {
    first: { id: string; name: string }[];
    later: { id: string; name: string; why?: string }[];
    chosen: string[] | null;
  } | null;
  doc: PlanDoc | null;
  /** What the last change did. */
  lastChange: string | null;
}

export interface BuildState {
  startedAt: number;
  engine: Engine;
  tasks: BuildTask[];
  /** In the order the tree lists them. */
  files: BuildFile[];
  /** The file being written now, or the last one. */
  activePath: string | null;
  checks: BuildCheck[];
  /** Screens that are real now, no longer sketches. */
  readyScreens: string[];
  /** The look can be approved: this version, with this fingerprint. Null before and after. */
  look: { version: number; hash: string } | null;
  finished: string | null;
}

export interface ProjectState {
  /** The last event applied. */
  seq: number;
  /** The furthest step reached. */
  step: Step;
  idea: string;
  title: string;
  /** From the approval page; null until there is one. */
  size: SizeId | null;
  /** The approval page, when the Brief carries a complete package. */
  package: PackageView | null;
  work: Work | null;
  failure: { work: WorkKind; code: string; text: string; retry: boolean } | null;
  chat: ChatEntry[];
  understood: { items: UnderstoodItem[]; unclear: string[] } | null;
  batches: SentBatch[];
  answers: Record<string, AnswerRecord>;
  progress: Progress;
  soFar: SoFarRow[];
  /** Topics still open, in plain words. */
  stillOpen: string[];
  sketch: Sketch | null;
  brief: BriefDoc | null;
  research: ResearchState | null;
  /** This project has no research: the plan follows the Brief. */
  skipsResearch: boolean;
  plan: PlanState | null;
  build: BuildState | null;
  approvals: Partial<Record<Gate, Approval>>;
  /** Every version of the Brief and the plan, oldest first. */
  versions: DocVersion[];
  sources: ProjectSource[];
  /** The last approval that was refused, until something else happens. */
  refused: { gate: Gate; reason: "old_version" | "blocked" | "not_ready"; text: string } | null;
}

// ---- where the events come from --------------------------------------------------------------------

/** "example": a recorded run plays; "live": our agents answer; "look": a finished example, read only. */
export type Mode = "example" | "live" | "look";

export type Link = "connecting" | "open" | "reconnecting" | "offline";

export interface Transport {
  mode: Mode;
  /**
   * Delivers every event after `after`, in order, then new ones as they happen, until the returned
   * function is called. Events may arrive twice; the session drops repeats by `seq`.
   */
  open(
    after: number,
    sink: { event: (events: StudioEvent[]) => void; link: (link: Link) => void },
  ): () => void;
  send(command: StudioCommand): Promise<SendResult>;
  /** Gives the agents a file, where they can take one. */
  attach?(file: File): Promise<SendResult>;
  /** The text of one file of the plan, asked for when someone opens it. */
  file?(path: string): Promise<string | null>;
  /** The long document of the complete package (markdown), asked for when someone opens it. */
  document?(): Promise<string | null>;
  /** What a change of the plan would cost. Null: it costs nothing, or nobody can say. */
  cost?(change: ChangePlan): Promise<ChangeCost | null>;
}

/** What the phone and the map need to draw this project, whatever step it is in. */
export interface Drawing {
  preview: PreviewModel;
  /** The screen the homepage and the project card show. */
  heroScreen: string;
}
