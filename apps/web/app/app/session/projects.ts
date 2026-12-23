import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { cardOf, closest, HOME_CARD, loadRecording } from "~/demo/recordings";
import { direct, playTo, type Until } from "./director";
import { emptyState, reduce } from "./reducer";
import { type ProjectSummary, summarize } from "./status";
import { titleFromIdea } from "./title";
import type { Answer, TimedCommand } from "./types";

/**
 * The projects of this browser. An example project is only its idea and the person's commands with
 * their times: the director (director.ts) works out everything else from them, so there is nothing that
 * can fall out of step. A live project keeps the ids it has at our agents.
 */
export interface SavedProject {
  id: string;
  /** "example": a recording plays; "live": our agents answer (session/live/). */
  source: "example" | "live";
  /** The recording that plays (examples). */
  recording: string;
  /** The person typed this idea; the recording is only the closest example to it. */
  own: boolean;
  /** One of the examples every new list starts with. */
  seeded?: boolean;
  idea: string;
  title: string;
  /** Epoch milliseconds. */
  startedAt: number;
  updatedAt: number;
  commands: TimedCommand[];
  /** Answers picked but not sent yet, by question. */
  drafts: Record<string, Answer>;
  /** What is typed in the text box and not sent yet. */
  say: string;
  /** Areas of a large plan the person has ticked off while reading it. */
  looked?: string[];
  /** The last event the person has seen, and when: for "Since you left". */
  seen: { seq: number; at: number };
  /** Where it stood when it was last open. */
  summary: ProjectSummary;
  /** Ids at our agents, by agent ("compass": "ses_..."). */
  live?: Record<string, string>;
}

interface ProjectsState {
  projects: Record<string, SavedProject>;
  /** The examples were added once; deleting them must not bring them back. */
  seeded: boolean;
  add: (project: SavedProject) => void;
  update: (id: string, patch: Partial<Omit<SavedProject, "id">>) => void;
  /** Adds a command at the end; the times of a project's commands only grow. Returns its time. */
  command: (id: string, command: TimedCommand["command"], at: number) => number;
  remove: (id: string) => void;
}

const START: ProjectSummary = {
  step: "questions",
  turn: "you",
  line: "Choose how big your app is",
  size: null,
  screens: null,
};

const KEY = "mobigen-studio";
const saved = createJSONStorage<Partial<ProjectsState>>(() => localStorage);

export const useProjects = create<ProjectsState>()(
  persist(
    (set) => ({
      projects: {},
      seeded: false,
      add: (project) => set((s) => ({ projects: { ...s.projects, [project.id]: project } })),
      update: (id, patch) =>
        set((s) => {
          const current = s.projects[id];
          return current ? { projects: { ...s.projects, [id]: { ...current, ...patch } } } : s;
        }),
      command: (id, command, at) => {
        let time = at;
        set((s) => {
          const current = s.projects[id];
          if (!current) return s;
          time = Math.max(at, (current.commands.at(-1)?.at ?? current.startedAt) + 1);
          const commands = [...current.commands, { at: time, command }];
          return { projects: { ...s.projects, [id]: { ...current, commands, updatedAt: time } } };
        });
        return time;
      },
      remove: (id) =>
        set((s) => {
          const { [id]: _gone, ...rest } = s.projects;
          return { projects: rest };
        }),
    }),
    {
      name: KEY,
      version: 1,
      // as in state/ui.ts: nothing is written before the saved projects are loaded
      storage: {
        getItem: (name) => saved?.getItem(name) ?? null,
        setItem: (name, value) => {
          if (useProjects.persist.hasHydrated()) saved?.setItem(name, value);
        },
        removeItem: (name) => saved?.removeItem(name),
      },
      skipHydration: true,
      partialize: (s) => ({ projects: s.projects, seeded: s.seeded }),
    },
  ),
);

/** Loads the saved projects once; safe to call from a loader and from an effect. */
export async function projectsLoaded(): Promise<void> {
  if (!useProjects.persist.hasHydrated()) await useProjects.persist.rehydrate();
}

/** True once the saved projects are loaded; pages built ahead of time start without them. */
export function useProjectsReady(): boolean {
  return useSyncExternalStore(
    (onChange) => useProjects.persist.onFinishHydration(onChange),
    () => useProjects.persist.hasHydrated(),
    () => false,
  );
}

/** Another tab changed something: take it over. Returns a function that stops listening. */
export function followOtherTabs(): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) void useProjects.persist.rehydrate();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const blank = (patch: Pick<SavedProject, "idea" | "title" | "recording" | "own">): SavedProject => {
  const at = Date.now();
  return {
    id: newId(),
    source: "example",
    startedAt: at,
    updatedAt: at,
    commands: [],
    drafts: {},
    say: "",
    seen: { seq: 0, at },
    summary: START,
    ...patch,
  };
};

/** The example that plays for an idea: the closest one, or the homepage's own when none fits. */
const cardFor = (idea: string) => closest(idea) ?? HOME_CARD;

/** Fetches what a project from this idea needs, while it is still being typed. */
export const warmProject = (idea: string) => void loadRecording(cardFor(idea.trim()).slug).catch(() => {});

/**
 * Starts a project from an idea and returns its id. Without our agents the closest recorded example
 * plays (the homepage's own when none fits), and the page says so. An idea that is word for word an
 * example's is that example.
 */
export function startProject(idea: string, slug?: string): string {
  const text = idea.trim();
  const card = cardOf(slug) ?? cardFor(text);
  const own = card.idea.trim().toLowerCase() !== text.toLowerCase();
  const title = own ? titleFromIdea(text) : card.title;
  const project = blank({ idea: text, title, recording: card.slug, own });
  useProjects.getState().add(project);
  return project.id;
}

/** A project that is already at some step, as if someone had agreed with everything until now. */
export async function projectAt(slug: string, until: Until, minutesAgo = 0): Promise<SavedProject> {
  const recording = await loadRecording(slug);
  const { idea, title } = recording;
  const end = Date.now() - minutesAgo * 60_000;
  const { startedAt, commands } = playTo(recording, { idea, title }, until, end);
  const log = direct({ recording, project: { idea, title, startedAt }, commands });
  return {
    ...blank({ idea, title, recording: slug, own: false }),
    startedAt,
    commands,
    updatedAt: end,
    seen: { seq: log.at(-1)?.seq ?? 0, at: end },
    summary: summarize(reduce(emptyState(), log)),
  };
}

/** What a new list starts with: one example at every kind of moment. */
const SEEDS: readonly { slug: string; until: Until; minutesAgo: number }[] = [
  { slug: "yoga-studio", until: "brief", minutesAgo: 24 },
  { slug: "table-ordering", until: "build", minutesAgo: 95 },
  { slug: "produce-market", until: "research", minutesAgo: 60 * 5 },
  { slug: "freight-fleet", until: "plan", minutesAgo: 60 * 26 },
];

let adding: Promise<void> | null = null;

/**
 * Puts the examples in the list, once and all together. Deleting them does not bring them back. A visit
 * that ends before they are here, or has no connection, leaves them for the next one.
 */
export async function addExamples(): Promise<void> {
  await projectsLoaded();
  if (useProjects.getState().seeded) return;
  const seeds = SEEDS.filter(({ slug }) => cardOf(slug));
  adding ??= Promise.all(seeds.map((x) => projectAt(x.slug, x.until, x.minutesAgo)))
    .then((list) => {
      const examples = Object.fromEntries(list.map((p) => [p.id, { ...p, seeded: true }]));
      useProjects.setState((s) => ({ seeded: true, projects: { ...s.projects, ...examples } }));
    })
    .catch(() => {})
    .finally(() => {
      adding = null;
    });
  await adding;
}

/** Where a project stands now, also when it went on by itself since it was last open. */
export async function summaryNow(project: SavedProject): Promise<ProjectSummary> {
  if (project.source !== "example" || project.summary.turn !== "mobigen") return project.summary;
  const recording = await loadRecording(project.recording);
  const now = Date.now();
  const log = direct({ recording, project, commands: project.commands });
  return summarize(
    reduce(
      emptyState(),
      log.filter((e) => e.at <= now),
    ),
  );
}
