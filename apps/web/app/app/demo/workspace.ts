import type { Answer, Approval, DemoNote, DemoProject, Stage } from "./projects";
import type { DemoQuestion, PlanModel, ResearchEvent, Scenario } from "./types";

/**
 * The plain logic of the workspace demo: grouping questions, reading answers, how far the
 * preview has grown, the Brief and plan documents, their short hashes and the stage jumps.
 * No React and no store here, so every rule is unit-tested (tests/unit/demo-workspace.test.ts).
 * When the site is connected, these values come from Compass, Research and Spec instead.
 */

/** Same order as STAGES in projects.ts (kept here so this file needs no store at run time). */
export const STAGE_ORDER: readonly Stage[] = ["interview", "brief", "research", "plan", "handoff"];

export function stageIndex(stage: Stage): number {
  return STAGE_ORDER.indexOf(stage);
}

export function isStage(value: unknown): value is Stage {
  return typeof value === "string" && (STAGE_ORDER as readonly string[]).includes(value);
}

// ---- questions and answers --------------------------------------------------------------

export interface QuestionGroup {
  index: number;
  title: string;
  questions: DemoQuestion[];
  /** Position of the group's first question in the whole interview (0-based). */
  start: number;
}

/** Questions of one theme that follow each other form one group (one card, one submit). */
export function groupQuestions(scenario: Scenario): QuestionGroup[] {
  const groups: QuestionGroup[] = [];
  scenario.questions.forEach((q, i) => {
    const last = groups[groups.length - 1];
    if (last && last.title === q.group) last.questions.push(q);
    else groups.push({ index: groups.length, title: q.group, questions: [q], start: i });
  });
  return groups;
}

/** The recommended option ids: one for "choose one", every recommended one for "pick many". */
export function recommendedPicks(q: DemoQuestion): string[] {
  const rec = q.options.filter((o) => o.recommended).map((o) => o.id);
  const first = q.options.slice(0, 1).map((o) => o.id);
  if (q.kind === "choose_one") return rec.length > 0 ? rec.slice(0, 1) : first;
  return rec.length > 0 ? rec : first;
}

export function isAnswered(a: Answer | undefined): boolean {
  if (!a) return false;
  if ("youDecide" in a) return true;
  if ("picks" in a) return a.picks.length > 0 || Boolean(a.text?.trim());
  return a.text.trim().length > 0;
}

/** "You decide" (or "Decide the rest for me"): we chose, and the Brief lists it under "We assumed". */
export function isAssumed(a: Answer | undefined): boolean {
  return Boolean(a && "youDecide" in a);
}

/** The option ids an answer stands for ("You decide" stands for the recommended ones). */
export function picksOf(q: DemoQuestion, a: Answer | undefined): string[] {
  if (!a) return [];
  if ("youDecide" in a) return recommendedPicks(q);
  if ("picks" in a) return a.picks.filter((id) => q.options.some((o) => o.id === id));
  return [];
}

/** The person's own words in an answer, if any. */
export function customText(a: Answer | undefined): string | undefined {
  if (!a || "youDecide" in a) return undefined;
  const text = a.text?.trim();
  return text ? text : undefined;
}

/** An answer in plain words: the labels picked, then the person's own words. */
export function answerText(q: DemoQuestion, a: Answer | undefined): string {
  if (!isAnswered(a)) return "Not answered yet";
  const labels = picksOf(q, a).map((id) => q.options.find((o) => o.id === id)?.label ?? id);
  const text = customText(a);
  if (text) labels.push(text);
  return labels.join(", ");
}

/** True when an explicit answer is exactly the recommended choice, with no words of its own. */
export function isRecommendedAnswer(q: DemoQuestion, a: Answer | undefined): boolean {
  if (!a || !("picks" in a) || customText(a)) return false;
  const rec = recommendedPicks(q);
  return a.picks.length === rec.length && rec.every((id) => a.picks.includes(id));
}

/** How many groups, from the first, are fully answered. */
export function answeredGroups(groups: QuestionGroup[], answers: Record<string, Answer>): number {
  const open = groups.findIndex((g) => !g.questions.every((q) => isAnswered(answers[q.id])));
  return open === -1 ? groups.length : open;
}

/** Fills every open question with its recommended answer, as explicit picks or as "You decide". */
export function fillAnswers(
  scenario: Scenario,
  answers: Record<string, Answer>,
  how: "picks" | "youDecide",
  fromGroup = 0,
): Record<string, Answer> {
  const next = { ...answers };
  for (const g of groupQuestions(scenario)) {
    if (g.index < fromGroup) continue;
    for (const q of g.questions) {
      if (isAnswered(next[q.id])) continue;
      next[q.id] = how === "picks" ? { picks: recommendedPicks(q) } : { youDecide: true };
    }
  }
  return next;
}

// ---- the preview growing part by part ----------------------------------------------------

export interface PreviewState {
  /** The screen to show. */
  screenId: string;
  /** Blocks visible on it (Phone `reveal`). */
  reveal: number;
  /** Every screen shown so far, in the order it first appeared, with the parts it reached. */
  screens: { id: string; reveal: number }[];
}

function blockCount(scenario: Scenario, screenId: string): number {
  return scenario.preview.screens.find((s) => s.id === screenId)?.blocks.length ?? 0;
}

/**
 * The preview after the first `groupsDone` groups are answered ("all" once the interview is
 * over: every screen complete). Before any answer, the first screen shows its first part.
 */
export function previewAfter(scenario: Scenario, groupsDone: number | "all"): PreviewState {
  const firstScreen = scenario.questions[0]?.screen ?? scenario.heroScreen;
  if (groupsDone === "all") {
    const last = [...scenario.questions].reverse().find((q) => q.screen)?.screen ?? scenario.heroScreen;
    return {
      screenId: last,
      reveal: blockCount(scenario, last),
      screens: scenario.preview.screens.map((s) => ({ id: s.id, reveal: s.blocks.length })),
    };
  }
  const groups = groupQuestions(scenario).slice(0, groupsDone);
  let screenId = firstScreen;
  let reveal = 1;
  const reached = new Map<string, number>([[firstScreen, 1]]);
  for (const g of groups) {
    for (const q of g.questions) {
      screenId = q.screen ?? screenId;
      reveal = Math.min(q.reveal, blockCount(scenario, screenId));
      reached.set(screenId, Math.max(reached.get(screenId) ?? 0, reveal));
    }
  }
  return {
    screenId,
    reveal,
    screens: [...reached.entries()].map(([id, r]) => ({ id, reveal: r })),
  };
}

/** Mobigen's short reply after a group is answered: what changed in the preview. */
export function ackAfterGroup(scenario: Scenario, groupIndex: number): string {
  const groups = groupQuestions(scenario);
  if (groupIndex >= groups.length - 1) return "Thanks, that's everything I need.";
  const before = previewAfter(scenario, groupIndex);
  const after = previewAfter(scenario, groupIndex + 1);
  const name = scenario.preview.screens.find((s) => s.id === after.screenId)?.name ?? "app";
  if (after.screenId !== before.screenId) return `Got it. I started the ${name} screen in the preview.`;
  const delta = after.reveal - before.reveal;
  if (delta <= 0) return "Got it. That shapes the plan more than the screen.";
  return `Got it. I added ${delta} ${delta === 1 ? "part" : "parts"} to the ${name} screen.`;
}

/** Mobigen's first reply to the idea. */
export function introText(scenario: Scenario): string {
  const groups = groupQuestions(scenario).length;
  const n = scenario.questions.length;
  return `Thanks! I'll ask ${n} short questions in ${groups} groups, then write a plain-language Brief for you to approve. Pick an answer, write your own, or let me decide.`;
}

// ---- the Brief ---------------------------------------------------------------------------

export interface BriefDocRow {
  label: string;
  value: string;
  assumed: boolean;
  /** The value is the person's own answer (it differs from what we would have chosen). */
  yours?: boolean;
}

export interface BriefDoc {
  version: number;
  sections: { id: string; title: string; rows: BriefDocRow[] }[];
  /** Questions answered by "You decide" or "Decide the rest for me". */
  assumed: { question: string; answer: string }[];
  /** Every question and its answer, in the order asked. */
  answers: { id: string; group: string; question: string; answer: string; assumed: boolean }[];
  /** What the person typed in the chat box before Gate 1. */
  notes: string[];
}

type ProjectDocs = Pick<DemoProject, "answers"> &
  Partial<Pick<DemoProject, "notes" | "briefVersion" | "planVersion" | "researchChoices">>;

export function notesFor(notes: DemoNote[] | undefined, stages: Stage[]): string[] {
  return (notes ?? []).filter((n) => stages.includes(n.stage)).map((n) => n.text);
}

/** The Brief as the person reads it: the scenario's sections with their answers reflected. */
export function briefDoc(scenario: Scenario, project: ProjectDocs): BriefDoc {
  const byId = new Map(scenario.questions.map((q) => [q.id, q]));
  const sections = scenario.brief.map((section) => ({
    id: section.id,
    title: section.title,
    rows: section.rows.map((row): BriefDocRow => {
      const q = row.from ? byId.get(row.from) : undefined;
      const a = q ? project.answers[q.id] : undefined;
      if (!q || !isAnswered(a)) return { label: row.label, value: row.value, assumed: Boolean(row.assumed) };
      if (isAssumed(a)) return { label: row.label, value: row.value, assumed: true };
      if (isRecommendedAnswer(q, a)) return { label: row.label, value: row.value, assumed: false };
      return { label: row.label, value: answerText(q, a), assumed: false, yours: true };
    }),
  }));
  const answers = scenario.questions.map((q) => ({
    id: q.id,
    group: q.group,
    question: q.prompt,
    answer: answerText(q, project.answers[q.id]),
    assumed: isAssumed(project.answers[q.id]),
  }));
  return {
    version: project.briefVersion ?? 1,
    sections,
    assumed: answers.filter((a) => a.assumed).map((a) => ({ question: a.question, answer: a.answer })),
    answers,
    notes: notesFor(project.notes, ["interview", "brief"]),
  };
}

// ---- research ----------------------------------------------------------------------------

export const DEFAULT_CHOICES = ["Yes, include it", "Leave it out"] as const;

export interface ResearchProgress {
  /** Events that have happened by now, in order, with their index in the scenario. */
  shown: { index: number; event: ResearchEvent }[];
  findings: ResearchEvent[];
  confirms: { index: number; event: ResearchEvent }[];
  searches: number;
  reads: number;
  /** 0..1: findings and items to confirm found so far, out of all of them. */
  coverage: number;
  done: boolean;
  /** When the last event happens (ms). */
  duration: number;
  /** The checks research planned (from the "plan" event). */
  checks: string[];
}

/** Research as it stands `elapsed` milliseconds after it started. */
export function researchAt(events: ResearchEvent[], elapsed: number): ResearchProgress {
  const shown = events.map((event, index) => ({ index, event })).filter(({ event }) => event.at <= elapsed);
  const found = (e: ResearchEvent) => e.kind === "finding" || e.kind === "confirm";
  const total = events.filter(found).length;
  const got = shown.filter(({ event }) => found(event)).length;
  const duration = events.reduce((m, e) => Math.max(m, e.at), 0);
  const plan = events.find((e) => e.kind === "plan");
  return {
    shown,
    findings: shown.filter(({ event }) => event.kind === "finding").map(({ event }) => event),
    confirms: shown.filter(({ event }) => event.kind === "confirm"),
    searches: shown.filter(({ event }) => event.kind === "search").length,
    reads: shown.filter(({ event }) => event.kind === "read").length,
    coverage: total === 0 ? 1 : got / total,
    done: elapsed >= duration,
    duration,
    checks: plan?.items ?? [],
  };
}

// ---- the plan ----------------------------------------------------------------------------

export interface PlanDoc extends PlanModel {
  version: number;
  counts: { areas: number; screens: number; journeys: number; data: number };
  /** Research items the person confirmed, with their choice. */
  confirmed: { text: string; choice: string }[];
  /** What the person typed in the chat box after Gate 1. */
  notes: string[];
}

export function planDoc(scenario: Scenario, project: ProjectDocs): PlanDoc {
  const plan = scenario.plan;
  const confirmed = Object.entries(project.researchChoices ?? {})
    .map(([index, choice]) => ({ text: scenario.research[Number(index)]?.text ?? "", choice }))
    .filter((c) => c.text);
  return {
    ...plan,
    version: project.planVersion ?? 1,
    counts: {
      areas: plan.areas.length,
      screens: plan.areas.reduce((n, a) => n + a.screens.length, 0),
      journeys: plan.journeys.length,
      data: plan.data.length,
    },
    confirmed,
    notes: notesFor(project.notes, ["research", "plan"]),
  };
}

// ---- hashes ------------------------------------------------------------------------------

/** JSON with object keys sorted, so the same content always gives the same text. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map((v) => stableStringify(v ?? null)).join(",")}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((k) => record[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`).join(",")}}`;
}

/** The first 7 hex characters of the SHA-256 of the content (what an approval names). */
export async function shortHash(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(stableStringify(value));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
    .slice(0, 7);
}

// ---- where the conversation is -----------------------------------------------------------

/** The point a chat note follows: "start", "g0".."gN" (after a group), or the stage name. */
export function checkpointOf(scenario: Scenario, project: Pick<DemoProject, "stage" | "answers">): string {
  if (project.stage !== "interview") return project.stage;
  const done = answeredGroups(groupQuestions(scenario), project.answers);
  return done === 0 ? "start" : `g${done - 1}`;
}

// ---- jumping to a stage (?stage=) ----------------------------------------------------------

async function approvalOf(existing: Approval | undefined, version: number, content: unknown) {
  if (existing && existing.version === version) return existing;
  return { version, hash: await shortHash(content), at: new Date().toISOString() };
}

/**
 * What a project must look like to sit at `stage`: earlier questions answered with the
 * recommended options, earlier gates approved (version and hash of the current content),
 * later work undone. Answers and notes already given are kept where they still fit.
 */
export async function jumpPatch(
  scenario: Scenario,
  project: DemoProject,
  stage: Stage,
): Promise<Partial<Omit<DemoProject, "id">>> {
  const target = stageIndex(stage);
  if (stage === "interview") {
    return {
      stage,
      answers: {},
      notes: [],
      decidedRestFrom: undefined,
      briefVersion: 1,
      planVersion: 1,
      briefApproval: undefined,
      planApproval: undefined,
      researchDone: false,
      researchSkippedAt: undefined,
      researchChoices: undefined,
    };
  }
  const notes = (project.notes ?? []).filter((n) => stageIndex(n.stage) <= target);
  const answers = fillAnswers(scenario, project.answers, "picks");
  const next: DemoProject = {
    ...project,
    stage,
    answers,
    notes,
    briefVersion: project.briefVersion ?? 1,
    planVersion: target >= stageIndex("plan") ? (project.planVersion ?? 1) : 1,
  };
  const pastResearch = target > stageIndex("research");
  const briefApproval =
    target > stageIndex("brief")
      ? await approvalOf(project.briefApproval, next.briefVersion ?? 1, briefDoc(scenario, next))
      : undefined;
  const planApproval =
    target > stageIndex("plan")
      ? await approvalOf(project.planApproval, next.planVersion ?? 1, planDoc(scenario, next))
      : undefined;
  return {
    stage,
    answers,
    notes,
    briefVersion: next.briefVersion,
    planVersion: next.planVersion,
    briefApproval,
    planApproval,
    researchDone: pastResearch,
    researchSkippedAt: pastResearch ? project.researchSkippedAt : undefined,
    researchChoices: pastResearch ? project.researchChoices : undefined,
  };
}

/**
 * True when a project's answers and approvals fit its stage. A project that does not (an
 * example seeded at "plan" with no answers, or one saved by an older demo) is repaired with
 * `jumpPatch` to its own stage before it is shown.
 */
export function isConsistent(scenario: Scenario, project: DemoProject): boolean {
  const at = stageIndex(project.stage);
  if (at < 0) return false;
  if (at === 0) return true;
  const groups = groupQuestions(scenario);
  if (answeredGroups(groups, project.answers) < groups.length) return false;
  if (at > stageIndex("brief") && !project.briefApproval) return false;
  if (at > stageIndex("research") && !project.researchDone) return false;
  if (at > stageIndex("plan") && !project.planApproval) return false;
  return true;
}
