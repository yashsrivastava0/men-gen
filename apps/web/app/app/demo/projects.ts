import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { exampleApprovals, exampleProjects } from "./examples";
import { pickScenario, scenarioById } from "./index";

/** The five stages of a project, in order (the two gates sit after "brief" and "plan"). */
export type Stage = "interview" | "brief" | "research" | "plan" | "handoff";
export const STAGES: readonly Stage[] = ["interview", "brief", "research", "plan", "handoff"] as const;
export const STAGE_LABEL: Record<Stage, string> = {
  interview: "Questions",
  brief: "Brief",
  research: "Research",
  plan: "Plan",
  handoff: "Handed off",
};

/** One approval at a gate: which version of the document, its short hash, and when. */
export interface Approval {
  version: number;
  hash: string;
  at: string;
}

/**
 * An answer: chosen option ids (with the person's own words next to them, for "pick many"),
 * "you decide", or only the person's own words ("Something else").
 */
export type Answer = { picks: string[]; text?: string } | { youDecide: true } | { text: string };

/** Something the person typed in the chat box; it is noted for the Brief or the plan. */
export interface DemoNote {
  id: string;
  text: string;
  /** The stage it was typed in: decides where it goes (Brief, plan) and how Mobigen replies. */
  stage: Stage;
  /** The point of the conversation it follows (see demo/workspace.ts `checkpointOf`). */
  after: string;
  /** The document version this note created (a Brief or plan change makes the next version). */
  version?: number;
  at: string;
}

export interface DemoProject {
  id: string;
  scenarioId: string;
  idea: string;
  title: string;
  stage: Stage;
  answers: Record<string, Answer>;
  briefApproval?: Approval;
  planApproval?: Approval;
  researchDone: boolean;
  /** Research was skipped this many milliseconds in: only the findings before it count. */
  researchSkippedAt?: number;
  /** Answers to research's "please confirm" items, by the event's index in the scenario. */
  researchChoices?: Record<string, string>;
  /** "Decide the rest for me" was pressed in this question group (index). */
  decidedRestFrom?: number;
  /** What the person typed in the chat box, in order. */
  notes?: DemoNote[];
  /** The Brief's version (1 until a change is asked for before Gate 1). */
  briefVersion?: number;
  /** The plan's version (1 until a change is asked for before Gate 2). */
  planVersion?: number;
  /** Seeded example projects are marked so the list can say so. */
  example?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ProjectsState {
  projects: Record<string, DemoProject>;
  /** The examples were added once; deleting them must not bring them back. */
  seeded: boolean;
  /**
   * Creates a project from a typed idea and returns its id. The example scenario is the one
   * closest to the idea, unless a known scenario id is given.
   */
  create: (idea: string, scenarioId?: string) => string;
  update: (id: string, patch: Partial<Omit<DemoProject, "id">>) => void;
  remove: (id: string) => void;
  /**
   * Adds the example projects once (one per scenario, each at another stage; demo/examples.json),
   * so the list is never empty on a first visit.
   */
  seedExamples: () => void;
}

const now = () => new Date().toISOString();
const newId = () => `p-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;

/** A short title from an idea: its first words, without the leading verb phrase. */
export function titleFromIdea(idea: string): string {
  const clean = idea
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "");
  const all = clean.split(" ");
  const joiner = (w: string | undefined) => JOINERS.has((w ?? "").toLowerCase().replace(/[,;:]$/, ""));
  let words = all.slice(0, 7);
  // a long idea is cut at a natural break ("Let members book yoga classes | and buy passes")
  if (all.length > 7) {
    const cut = words.findLastIndex((w, i) => i >= 4 && joiner(w));
    if (cut > 0) words = words.slice(0, cut);
  }
  // and a title never ends on a joining word ("... appointments at our")
  while (words.length > 3 && joiner(words.at(-1))) words.pop();
  const title = words.join(" ").replace(/[,;:]$/, "");
  return title.length > 0 ? title.charAt(0).toUpperCase() + title.slice(1) : "New app";
}

const JOINERS = new Set([
  "a",
  "an",
  "and",
  "at",
  "for",
  "from",
  "in",
  "of",
  "on",
  "or",
  "our",
  "my",
  "the",
  "their",
  "to",
  "with",
  "your",
]);

export const useProjects = create<ProjectsState>()(
  persist(
    (set, get) => ({
      projects: {},
      seeded: false,
      create: (idea, scenarioId) => {
        const scenario = scenarioById(scenarioId) ?? pickScenario(idea);
        const id = newId();
        const project: DemoProject = {
          id,
          scenarioId: scenario.id,
          idea,
          title: titleFromIdea(idea),
          stage: "interview",
          answers: {},
          researchDone: false,
          createdAt: now(),
          updatedAt: now(),
        };
        set((s) => ({ projects: { ...s.projects, [id]: project } }));
        return id;
      },
      update: (id, patch) =>
        set((s) => {
          const current = s.projects[id];
          if (!current) return s;
          return { projects: { ...s.projects, [id]: { ...current, ...patch, updatedAt: now() } } };
        }),
      remove: (id) =>
        set((s) => {
          const { [id]: _gone, ...rest } = s.projects;
          return { projects: rest };
        }),
      seedExamples: () => {
        if (get().seeded) return;
        if (Object.keys(get().projects).length > 0) {
          set({ seeded: true });
          return;
        }
        const examples = exampleProjects();
        set({ projects: Object.fromEntries(examples.map((p) => [p.id, p])), seeded: true });
        // An approval names the hash of the document it approves, which takes a moment to
        // compute; an example the person already changed or deleted is left alone.
        for (const example of examples) {
          void exampleApprovals(example).then((approvals) =>
            set((s) => {
              const current = s.projects[example.id];
              if (!current || current.updatedAt !== example.updatedAt) return s;
              return { projects: { ...s.projects, [example.id]: { ...current, ...approvals } } };
            }),
          );
        }
      },
    }),
    { name: "mobigen-projects", storage: createJSONStorage(() => localStorage) },
  ),
);
