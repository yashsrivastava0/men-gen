import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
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

/** An answer: chosen option ids, "you_decide", or the person's own words. */
export type Answer = { picks: string[] } | { youDecide: true } | { text: string };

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
  /** Seeded example projects are marked so the list can say so. */
  example?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ProjectsState {
  projects: Record<string, DemoProject>;
  /** The examples were added once; deleting them must not bring them back. */
  seeded: boolean;
  /** Creates a project from a typed idea and returns its id. */
  create: (idea: string) => string;
  update: (id: string, patch: Partial<Omit<DemoProject, "id">>) => void;
  remove: (id: string) => void;
  /** Adds the example projects once, so the list is never empty on a first visit. */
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
  const words = clean.split(" ");
  const title = words.slice(0, 6).join(" ");
  return title.length > 0 ? title.charAt(0).toUpperCase() + title.slice(1) : "New app";
}

export const useProjects = create<ProjectsState>()(
  persist(
    (set, get) => ({
      projects: {},
      seeded: false,
      create: (idea) => {
        const scenario = pickScenario(idea);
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
        const scenario = scenarioById("table-ordering");
        if (!scenario) return;
        const at = now();
        const example: DemoProject = {
          id: "example-table-ordering",
          scenarioId: scenario.id,
          idea: scenario.idea,
          title: scenario.title,
          stage: "plan",
          answers: {},
          researchDone: true,
          example: true,
          createdAt: at,
          updatedAt: at,
        };
        set({ projects: { [example.id]: example }, seeded: true });
      },
    }),
    { name: "mobigen-projects", storage: createJSONStorage(() => localStorage) },
  ),
);
